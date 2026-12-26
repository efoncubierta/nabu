// Package chrome drives a private headless Chrome.
package chrome

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"
)

// Chrome is a headless browser with its own empty profile, driven over a pipe:
// JSON messages separated by zero bytes. No port is opened.
type Chrome struct {
	cmd     *exec.Cmd
	profile string
	to      io.WriteCloser

	mu      sync.Mutex
	next    int
	waiting map[int]chan reply
	closed  error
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
	ID     int             `json:"id"`
	Result json.RawMessage `json:"result"`
	Error  *struct {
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
		return nil, errors.New("Chrome keeps its sandbox only for ordinary users: run Nabu as one, not as root")
	}
	cmd.ExtraFiles = []*os.File{childIn, childOut} // file descriptors 3 and 4 in the child
	if err := cmd.Start(); err != nil {
		os.RemoveAll(profile)
		return nil, fmt.Errorf("start Chrome: %w", err)
	}
	childIn.Close()
	childOut.Close()
	c := &Chrome{cmd: cmd, profile: profile, to: to, waiting: map[int]chan reply{}}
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
		if json.Unmarshal(raw[:len(raw)-1], &m) != nil || m.ID == 0 {
			continue // an event, not an answer
		}
		c.mu.Lock()
		ch := c.waiting[m.ID]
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
	c.mu.Lock()
	defer c.mu.Unlock()
	c.closed = ErrClosed
	for id, ch := range c.waiting {
		ch <- reply{Err: c.closed}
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
	if err == nil {
		c.waiting[id] = ch
		_, err = c.to.Write(append(body, 0))
	}
	c.mu.Unlock()
	if err != nil {
		return err
	}
	select {
	case <-ctx.Done():
		return context.Cause(ctx)
	case r := <-ch:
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
}

// Size is a page's size in CSS pixels, and how many real pixels each one has.
type Size struct {
	Width, Height int
	Scale         float64
}

// Blank opens an empty page.
func (c *Chrome) Blank(ctx context.Context, url string, size Size) (*Tab, error) {
	var target struct{ TargetID string }
	if err := c.call(ctx, "", "Target.createTarget", obj{"url": "about:blank"}, &target); err != nil {
		return nil, err
	}
	var attached struct{ SessionID string }
	if err := c.call(ctx, "", "Target.attachToTarget", obj{"targetId": target.TargetID, "flatten": true}, &attached); err != nil {
		return nil, err
	}
	t := &Tab{c, attached.SessionID, target.TargetID}
	if err := t.Resize(ctx, size); err != nil {
		return nil, err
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
			return exec.LookPath(p)
		}
	}
	for _, p := range []string{"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"} {
		if found, err := exec.LookPath(p); err == nil {
			return found, nil
		}
	}
	return "", errors.New("Google Chrome is not installed, or NABU_CHROME should say where it is")
}
