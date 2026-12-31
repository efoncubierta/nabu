// Package chrome drives a private headless Chrome.
package chrome

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/efoncubierta/nabu/internal/needs"
)

// Chrome is a headless browser with its own empty profile, driven over a pipe:
// JSON messages separated by zero bytes. No port is opened.
type Chrome struct {
	cmd     *exec.Cmd
	profile string
	to      io.WriteCloser

	mu      sync.Mutex
	next    int
	waiting map[int]waiter
	closed  error
	said    *words
}

// words keeps the first that the browser says when something is wrong.
type words struct {
	mu  sync.Mutex
	all []byte
}

func (w *words) Write(b []byte) (int, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.all = append(w.all, b[:min(len(b), max(0, 8000-len(w.all)))]...)
	return len(b), nil
}

// why is ErrClosed, with the reason if it is one that somebody can do something about.
func (w *words) why() error {
	w.mu.Lock()
	defer w.mu.Unlock()
	if bytes.Contains(w.all, []byte("No usable sandbox")) || bytes.Contains(w.all, []byte("move to new namespace")) {
		return fmt.Errorf("%w: it can't make its sandbox here. In a container, set NABU_CHROME_SANDBOX=off. On Debian, sudo apt install chromium-sandbox. On Ubuntu, use Google Chrome", ErrClosed)
	}
	if m := fatal.FindSubmatch(w.all); m != nil {
		return fmt.Errorf("%w: %s", ErrClosed, m[1])
	}
	return ErrClosed
}

// fatal is the line that the browser writes before it stops by itself.
var fatal = regexp.MustCompile(`(?m):FATAL:[^\]]*\] (.{1,200})`)

// Chrome stops reading a message that is larger than this, and never says so.
const most = 100 << 20

type waiter struct {
	reply   chan reply
	session string
}

// ErrClosed means the browser is gone.
var ErrClosed = errors.New("Chrome closed unexpectedly")

// Gone says whether the browser has to be started again.
func (c *Chrome) Gone() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.closed != nil
}

type reply struct {
	Result json.RawMessage
	Err    error
}

type message struct {
	ID      int             `json:"id"`
	Method  string          `json:"method"`
	Session string          `json:"sessionId"`
	Result  json.RawMessage `json:"result"`
	Error   *struct {
		Message string `json:"message"`
	} `json:"error"`
}

// Start opens a browser. An empty path means the one that is installed.
func Start(path string) (*Chrome, error) {
	path, err := Find(path)
	if err != nil {
		return nil, err
	}
	profile, err := os.MkdirTemp("", "nabu-chrome-")
	if err != nil {
		return nil, err
	}
	childIn, to, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	from, childOut, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	// Painting 2D on the GPU gives slightly different edges from run to run, so a frame would
	// not depend only on its time. WebGL still uses the GPU.
	cmd := exec.Command(path, "--headless=new", "--disable-gpu-rasterization", "--remote-debugging-pipe", "--user-data-dir="+profile,
		"--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions",
		"--disable-background-networking", "--disable-component-update", "--hide-scrollbars", "--mute-audio",
		"--force-color-profile=srgb", "--disable-lcd-text", "--disable-background-timer-throttling",
		"--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank")
	if runtime.GOOS == "linux" { // containers give shared memory only 64 MB
		cmd.Args = slices.Insert(cmd.Args, 1, "--disable-dev-shm-usage")
	}
	// Most containers don't let Chrome make its sandbox. There, the container is the wall, and the page has no network: see decision 0008.
	if os.Getenv("NABU_CHROME_SANDBOX") == "off" {
		cmd.Args = slices.Insert(cmd.Args, 1, "--no-sandbox")
	} else if os.Geteuid() == 0 {
		return nil, errors.New("the browser doesn't draw for root: run nabu as an ordinary user, or in a container set NABU_CHROME_SANDBOX=off")
	}
	cmd.ExtraFiles = []*os.File{childIn, childOut} // file descriptors 3 and 4 in the child
	said := &words{}
	cmd.Stderr = said
	// A browser can leave a program running, such as the one that updates it, which keeps this open for many minutes.
	cmd.WaitDelay = time.Second
	if err := cmd.Start(); err != nil {
		os.RemoveAll(profile)
		return nil, fmt.Errorf("start Chrome: %w", err)
	}
	childIn.Close()
	childOut.Close()
	c := &Chrome{cmd: cmd, profile: profile, to: to, waiting: map[int]waiter{}, said: said}
	go c.listen(from)
	return c, nil
}

func (c *Chrome) listen(from io.Reader) {
	r := bufio.NewReaderSize(from, 1<<20)
	for {
		raw, err := r.ReadBytes(0)
		if err != nil {
			break
		}
		var m message
		if json.Unmarshal(raw[:len(raw)-1], &m) != nil {
			continue
		}
		if m.Method == "Inspector.targetCrashed" { // it will never answer
			c.mu.Lock()
			for id, w := range c.waiting {
				if w.session == m.Session {
					w.reply <- reply{Err: ErrClosed}
					delete(c.waiting, id)
				}
			}
			c.mu.Unlock()
		}
		if m.ID == 0 {
			continue // an event, not an answer
		}
		c.mu.Lock()
		ch := c.waiting[m.ID].reply
		delete(c.waiting, m.ID)
		c.mu.Unlock()
		if ch == nil {
			continue
		}
		if m.Error != nil {
			ch <- reply{Err: errors.New(m.Error.Message)}
		} else {
			ch <- reply{Result: m.Result}
		}
	}
	time.Sleep(50 * time.Millisecond) // for its last words
	c.mu.Lock()
	defer c.mu.Unlock()
	c.closed = c.said.why()
	for id, w := range c.waiting {
		w.reply <- reply{Err: c.closed}
		delete(c.waiting, id)
	}
}

func (c *Chrome) call(ctx context.Context, session, method string, params any, out any) error {
	ch := make(chan reply, 1)
	c.mu.Lock()
	if c.closed != nil {
		c.mu.Unlock()
		return c.closed
	}
	c.next++
	id := c.next
	body, err := json.Marshal(struct {
		ID      int    `json:"id"`
		Session string `json:"sessionId,omitempty"`
		Method  string `json:"method"`
		Params  any    `json:"params,omitempty"`
	}{id, session, method, params})
	if err == nil && len(body) > most {
		err = fmt.Errorf("%d MB is more than Chrome takes at once", len(body)>>20)
	}
	if err == nil {
		c.waiting[id] = waiter{ch, session}
		if _, gone := c.to.Write(append(body, 0)); gone != nil { // it closed before it was asked
			delete(c.waiting, id)
			c.mu.Unlock()
			time.Sleep(50 * time.Millisecond) // for its last words
			return c.said.why()
		}
	}
	c.mu.Unlock()
	if err != nil {
		return err
	}
	select {
	case <-ctx.Done():
		return context.Cause(ctx)
	case r := <-ch:
		if errors.Is(r.Err, ErrClosed) { // whatever was asked, that is not why
			return r.Err
		}
		if r.Err != nil {
			return fmt.Errorf("%s: %w", method, r.Err)
		}
		if out == nil {
			return nil
		}
		return json.Unmarshal(r.Result, out)
	}
}

func (c *Chrome) Close() {
	c.to.Close() // Chrome quits when the pipe closes
	done := make(chan struct{})
	go func() { c.cmd.Wait(); close(done) }()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		c.cmd.Process.Kill()
		<-done
	}
	os.RemoveAll(c.profile)
}

type obj = map[string]any

// Tab is one page showing one scene.
type Tab struct {
	chrome  *Chrome
	session string
	target  string
	context string // of a closed page
}

// Size is a page's size in CSS pixels, and how many real pixels each one has.
type Size struct {
	Width, Height int
	Scale         float64
}

// Blank opens an empty page.
func (c *Chrome) Blank(ctx context.Context, url string, size Size) (*Tab, error) {
	return c.blank(ctx, url, size, "")
}

// Closed opens an empty page for code that nobody here wrote. It has a profile of its own, and whatever it asks of a network, of this
// computer too, goes to a proxy that is not there. The policy of the page stops most of that before, but not that it goes to another address.
func (c *Chrome) Closed(ctx context.Context, url string) (*Tab, error) {
	var own struct{ BrowserContextID string }
	if err := c.call(ctx, "", "Target.createBrowserContext", obj{"proxyServer": "http://127.0.0.1:1", "proxyBypassList": "<-loopback>"}, &own); err != nil {
		return nil, err
	}
	return c.blank(ctx, url, Size{1280, 720, 1}, own.BrowserContextID)
}

func (c *Chrome) blank(ctx context.Context, url string, size Size, own string) (*Tab, error) {
	// In the background: a page that comes to the front makes Chrome draw the edges in the others in another way.
	// Each in a window of its own: Debian's Chromium, the one in our image, never paints a tab that is behind another, and a picture of it never comes.
	where := obj{"url": "about:blank", "background": true, "newWindow": true}
	if own != "" {
		where["browserContextId"] = own
	}
	var target struct{ TargetID string }
	if err := c.call(ctx, "", "Target.createTarget", where, &target); err != nil {
		return nil, err
	}
	var attached struct{ SessionID string }
	if err := c.call(ctx, "", "Target.attachToTarget", obj{"targetId": target.TargetID, "flatten": true}, &attached); err != nil {
		return nil, err
	}
	t := &Tab{c, attached.SessionID, target.TargetID, own}
	if err := errors.Join(t.Resize(ctx, size), t.call(ctx, "Inspector.enable", nil, nil)); err != nil {
		return nil, err
	}
	if own != "" { // calls between browsers don't use the proxy. Frames get the script too
		const none = `for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection']) delete globalThis[k];`
		if err := errors.Join(t.call(ctx, "Page.enable", nil, nil), t.call(ctx, "Page.addScriptToEvaluateOnNewDocument", obj{"source": none}, nil)); err != nil {
			return nil, err
		}
	}
	return t, t.call(ctx, "Page.navigate", obj{"url": url}, nil)
}

// Open opens a page and waits until it says it is ready.
func (c *Chrome) Open(ctx context.Context, url string, size Size) (*Tab, error) {
	t, err := c.Blank(ctx, url, size)
	if err != nil {
		return nil, err
	}
	var ok bool
	if err := t.Until(ctx, `document.readyState === 'complete' && 'ready' in window && 'seek' in window`); err != nil {
		return nil, err
	}
	return t, t.Eval(ctx, `window.ready.then(() => true)`, &ok)
}

// Until waits for a condition on the page.
func (t *Tab) Until(ctx context.Context, js string) error {
	ctx, cancel := context.WithTimeoutCause(ctx, 20*time.Second, errors.New("the page was not ready after 20 seconds"))
	defer cancel()
	for {
		var there bool
		if err := t.Eval(ctx, js, &there); err == nil && there {
			return nil
		}
		select {
		case <-ctx.Done():
			return context.Cause(ctx)
		case <-time.After(20 * time.Millisecond):
		}
	}
}

// Resize changes the size of the page.
func (t *Tab) Resize(ctx context.Context, size Size) error {
	return t.call(ctx, "Emulation.setDeviceMetricsOverride", obj{"width": size.Width, "height": size.Height, "deviceScaleFactor": size.Scale, "mobile": false}, nil)
}

// Stop ends whatever the page is doing and closes it, even if it is stuck.
func (t *Tab) Stop() {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	t.call(ctx, "Runtime.terminateExecution", nil, nil)
	t.chrome.call(ctx, "", "Target.closeTarget", obj{"targetId": t.target}, nil)
	if t.context != "" { // with every window it opened
		t.chrome.call(ctx, "", "Target.disposeBrowserContext", obj{"browserContextId": t.context}, nil)
	}
}

func (t *Tab) call(ctx context.Context, method string, params, out any) error {
	return t.chrome.call(ctx, t.session, method, params, out)
}

func (t *Tab) Eval(ctx context.Context, js string, out any) error {
	var r struct {
		Result           struct{ Value json.RawMessage }
		ExceptionDetails *struct {
			Text      string
			Exception struct{ Description string }
		}
	}
	if err := t.call(ctx, "Runtime.evaluate", obj{"expression": js, "awaitPromise": true, "returnByValue": true}, &r); err != nil {
		return err
	}
	if e := r.ExceptionDetails; e != nil {
		first, _, _ := strings.Cut(e.Exception.Description, "\n") // the rest is where in the script
		return fmt.Errorf("page error: %s", strings.TrimPrefix(first, "Error: "))
	}
	if out == nil || len(r.Result.Value) == 0 {
		return nil
	}
	return json.Unmarshal(r.Result.Value, out)
}

// Frame draws the scene at t seconds and returns it as a PNG.
func (t *Tab) Frame(ctx context.Context, seconds float64) ([]byte, error) {
	if err := t.Eval(ctx, fmt.Sprintf(`Promise.resolve(window.seek(%g)).then(() => true)`, seconds), nil); err != nil {
		return nil, err
	}
	var shot struct{ Data []byte }
	err := t.call(ctx, "Page.captureScreenshot", obj{"format": "png", "optimizeForSpeed": true}, &shot)
	return shot.Data, err
}

// Picture takes a picture of the page at a size.
func (t *Tab) Picture(ctx context.Context, size Size) ([]byte, error) {
	if err := t.Resize(ctx, size); err != nil {
		return nil, err
	}
	var shot struct{ Data []byte }
	err := t.call(ctx, "Page.captureScreenshot", obj{"format": "png"}, &shot)
	return shot.Data, err
}

// PDF prints the page, on paper of the size that its style sheet says.
func (t *Tab) PDF(ctx context.Context) ([]byte, error) {
	var made struct{ Data []byte }
	err := t.call(ctx, "Page.printToPDF", obj{"preferCSSPageSize": true, "printBackground": true, "generateTaggedPDF": true}, &made)
	return made.Data, err
}

// Find gives the Chrome to use: the one asked for, NABU_CHROME, or the first one installed.
func Find(path string) (string, error) {
	for _, p := range []string{path, os.Getenv("NABU_CHROME")} {
		if p != "" {
			found, err := exec.LookPath(p)
			if err != nil {
				err = fmt.Errorf("there is no browser at %s, where NABU_CHROME says", p)
			}
			return found, err
		}
	}
	home, _ := os.UserHomeDir()
	all := []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "microsoft-edge", "brave-browser"}
	for _, name := range []string{"Brave Browser", "Microsoft Edge", "Chromium", "Google Chrome"} { // the last one goes first
		in := "/Applications/" + name + ".app/Contents/MacOS/" + name
		all = slices.Insert(all, 0, in, home+in)
	}
	for _, p := range all {
		if found, err := exec.LookPath(p); err == nil {
			return found, nil
		}
	}
	return "", errors.New(needs.How(needs.Browser))
}
