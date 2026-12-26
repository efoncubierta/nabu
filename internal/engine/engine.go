// Package engine runs Nabu's engine, which is TypeScript, in a page of headless Chrome.
package engine

import (
	"cmp"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	nabuapi "github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/evanw/esbuild/pkg/api"
)

// Limit is how long one question may take. A scene that needs more is stopped.
const Limit = 30 * time.Second

// Look is what something is drawn with: a style or a kit, and the language of its words. A kit can have a revision: garden@3.
type Look struct{ Style, Lang string }

// Kits finds a kit. Revision 0 is the last one.
type Kits func(ctx context.Context, name string, revision int) (nabuapi.Kit, error)

// Engine answers questions about scenes. It opens Chrome at the first one, and a page for each style.
type Engine struct {
	source    fs.FS // Nabu's own files
	workspace string
	limit     time.Duration
	kits      Kits

	mu     sync.Mutex
	chrome *chrome.Chrome
	pages  map[string]*page
}

type page struct {
	busy  chan struct{} // one question at a time
	tab   *chrome.Tab
	stamp string
	used  time.Time
}

// Pages that stay open for the next question. Every revision of a kit in every language has its own.
const most = 8

// New makes an engine with Nabu's files and a workspace, whose packs/ folder may have more styles. Without kits there are only styles.
func New(source fs.FS, workspace string, kits Kits) *Engine {
	return &Engine{source: source, workspace: workspace, limit: Limit, kits: kits, pages: map[string]*page{}}
}

func (e *Engine) Close() {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.chrome != nil {
		e.chrome.Close()
		e.chrome = nil
	}
}

var named = regexp.MustCompile(`^[a-z0-9][a-z0-9-]*$`)

// pack finds a style's folder: in the workspace first, then in Nabu.
func (e *Engine) pack(name string) (fs.FS, bool, error) {
	if named.MatchString(name) {
		own := filepath.Join(e.workspace, "packs", name)
		if _, err := os.Stat(filepath.Join(own, "pack.json")); err == nil {
			return os.DirFS(own), false, nil
		}
		if in, err := fs.Sub(e.source, path.Join("packs", name)); err == nil {
			if _, err := fs.Stat(in, "pack.json"); err == nil {
				return in, true, nil
			}
		}
	}
	all, _ := e.Styles()
	var names []string
	for _, s := range all {
		names = append(names, s.Name)
	}
	if name == "" {
		return nil, false, &nabuapi.Error{Status: 400, Code: "no-style", Message: "say which style: " + strings.Join(names, ", ")}
	}
	return nil, false, &nabuapi.Error{Status: 404, Code: "no-such-style", Message: fmt.Sprintf("there is no style called %s. There is: %s", name, strings.Join(names, ", "))}
}

// Styles lists the styles there are.
func (e *Engine) Styles() ([]nabuapi.Style, error) {
	out := []nabuapi.Style{}
	for i, root := range []fs.FS{os.DirFS(e.workspace), e.source} {
		files, err := fs.Glob(root, "packs/*/pack.json")
		if err != nil {
			return nil, err
		}
		for _, f := range files {
			name := path.Base(path.Dir(f))
			if !named.MatchString(name) || slices.ContainsFunc(out, func(s nabuapi.Style) bool { return s.Name == name }) {
				continue
			}
			var about struct{ Title, About string }
			if b, err := fs.ReadFile(root, f); err == nil && json.Unmarshal(b, &about) == nil {
				out = append(out, nabuapi.Style{Name: name, Title: about.Title, About: about.About, BuiltIn: i == 1})
			}
		}
	}
	return out, nil
}

// Example is a finished scene or board in a style, if it has one.
func (e *Engine) Example(style, kind string) json.RawMessage {
	pack, _, err := e.pack(style)
	if err != nil {
		return nil
	}
	b, err := fs.ReadFile(pack, "examples/"+kind+".json")
	if err != nil {
		return nil
	}
	return b
}

// dressed is a style with everything a page needs to know.
type dressed struct {
	fs.FS
	name  string // each kit with its revision
	extra string // the kits, the language and the style's own translations, as JSON
}

// dress reads the name of a look: a style and the kits on it, such as clean,software,business@2. Without a style, it is the one the first kit was made with.
func (e *Engine) dress(ctx context.Context, look Look) (d dressed, err error) {
	var names []string
	kits, seen := []json.RawMessage{}, map[string]bool{}
	for i, name := range strings.Split(look.Style, ",") {
		name = strings.TrimSpace(name)
		id, rev, pinned := strings.Cut(name, "@")
		if seen[id] {
			return d, &nabuapi.Error{Status: 400, Code: "bad-name", Message: id + " is there twice"}
		}
		seen[id] = true
		if !pinned {
			f, _, missing := e.pack(name)
			if i == 0 && (missing == nil || e.kits == nil) {
				if missing != nil {
					return d, missing
				}
				d.FS, names = f, append(names, name)
				continue
			}
			if missing == nil {
				return d, &nabuapi.Error{Status: 400, Code: "bad-name", Message: name + " is a style, and there can only be one, which comes first. The rest are kits"}
			}
		}
		n := 0
		if pinned {
			if n, err = strconv.Atoi(rev); err != nil || n < 1 {
				return d, &nabuapi.Error{Status: 400, Code: "bad-name", Message: name + " is not a kit and its revision, such as garden@3"}
			}
		}
		if e.kits == nil {
			return d, &nabuapi.Error{Status: 404, Code: "no-such-style", Message: "there are no kits here"}
		}
		k, err := e.kits(ctx, id, n)
		if err != nil {
			return d, err
		}
		if i == 0 {
			if d.FS, _, err = e.pack(k.Base); err != nil {
				return d, err
			}
		}
		if name = id; k.Revision > 0 {
			name = fmt.Sprintf("%s@%d", id, k.Revision)
		}
		names, kits = append(names, name), append(kits, k.Content)
	}
	extra := map[string]any{"lang": cmp.Or(look.Lang, "en"), "kits": kits}
	if words, err := fs.ReadFile(d.FS, "words.json"); err == nil {
		extra["words"] = json.RawMessage(words)
	}
	b, err := json.Marshal(extra)
	d.name, d.extra = strings.Join(names, ","), string(b)
	return d, err
}

// Pin gives the name that will always look the same: each kit in it has its revision.
func (e *Engine) Pin(ctx context.Context, style string) (string, error) {
	d, err := e.dress(ctx, Look{Style: style})
	return d.name, err
}

// IsStyle says if there is a style with this name, which a kit then can't have.
func (e *Engine) IsStyle(name string) bool { _, _, err := e.pack(name); return err == nil }

// trim closes the pages that nobody has asked for the longest time.
func (e *Engine) trim(mine *page) {
	e.mu.Lock()
	defer e.mu.Unlock()
	var idle []*page
	for _, p := range e.pages {
		if p == mine {
			continue
		}
		select {
		case p.busy <- struct{}{}:
			defer func() { <-p.busy }()
			if p.tab != nil {
				idle = append(idle, p)
			}
		default:
		}
	}
	slices.SortFunc(idle, func(a, b *page) int { return b.used.Compare(a.used) })
	for _, p := range idle[min(len(idle), most-1):] {
		p.tab.Stop()
		p.tab = nil
	}
}

// Ask calls a function of apps/host/src/host.ts. Then, if there is one, runs before anybody else can use the page.
func (e *Engine) Ask(ctx context.Context, look Look, what string, out any, then func(context.Context, *chrome.Tab) error, args ...any) error {
	ctx, cancel := context.WithTimeoutCause(ctx, e.limit, &nabuapi.Error{Status: 422, Code: "too-slow", Message: fmt.Sprintf("the scene took more than %s to work out", e.limit)})
	defer cancel()
	pack, err := e.dress(ctx, look)
	if err != nil {
		return err
	}
	key := pack.name + " " + look.Lang
	e.mu.Lock()
	p := e.pages[key]
	if p == nil {
		p = &page{busy: make(chan struct{}, 1)}
		e.pages[key] = p
	}
	e.mu.Unlock()
	select {
	case p.busy <- struct{}{}:
		defer func() { <-p.busy }()
	case <-ctx.Done():
		return context.Cause(ctx)
	}

	p.used = time.Now()
	stamp := e.stamp(pack) + pack.extra
	if p.tab == nil || p.stamp != stamp {
		if p.tab != nil {
			p.tab.Stop()
			p.tab = nil
		}
		if p.tab, err = e.open(ctx, pack); err != nil {
			return err
		}
		p.stamp = stamp
		e.trim(p)
	}
	js, err := Call(what, args...)
	if err != nil {
		return err
	}
	err = p.tab.Eval(ctx, js, out)
	if err == nil && then != nil {
		err = then(ctx, p.tab)
	}
	if ctx.Err() != nil || errors.Is(err, chrome.ErrClosed) { // the page is stuck or gone, so the next question gets a new one
		p.tab.Stop()
		p.tab = nil
		if err == nil || ctx.Err() != nil {
			err = context.Cause(ctx)
		}
	}
	return err
}

func (e *Engine) open(ctx context.Context, pack dressed) (*chrome.Tab, error) {
	script, err := e.bundle(pack)
	if err != nil {
		return nil, err
	}
	e.mu.Lock()
	if e.chrome != nil && e.chrome.Gone() {
		e.chrome.Close()
		e.chrome = nil
	}
	if e.chrome == nil {
		if e.chrome, err = chrome.Start(""); err != nil {
			e.mu.Unlock()
			return nil, &nabuapi.Error{Status: 503, Code: "no-chrome", Message: err.Error()}
		}
	}
	c := e.chrome
	e.mu.Unlock()
	// The page may load nothing, or only fonts if the style has none of its own. Whatever is in a scene can't call anybody.
	policy := "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src data:"
	if _, err := fs.Stat(pack, "fonts/fonts.css"); err != nil {
		policy = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data:; connect-src https://fonts.googleapis.com https://fonts.gstatic.com"
	}
	tab, err := c.Blank(ctx, `data:text/html;charset=utf-8,<!doctype html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="`+policy+`"></head><body><div id="stage"></div></body></html>`, chrome.Size{Width: 1280, Height: 720, Scale: 1})
	if err != nil {
		return nil, err
	}
	if err := tab.Until(ctx, `document.readyState === 'complete' && !!document.getElementById('stage')`); err != nil {
		return nil, err
	}
	return tab, tab.Eval(ctx, script+"\ntrue", nil)
}

// Tabs opens pages of their own for a style, for work that takes long. Nobody waits for them. Stop each one after.
func (e *Engine) Tabs(ctx context.Context, look Look, n int) ([]*chrome.Tab, error) {
	pack, err := e.dress(ctx, look)
	if err != nil {
		return nil, err
	}
	var all []*chrome.Tab
	for range n {
		t, err := e.open(ctx, pack)
		if err != nil {
			for _, t := range all {
				t.Stop()
			}
			return nil, err
		}
		all = append(all, t)
	}
	return all, nil
}

// Call is a function of host.ts as JavaScript, with its arguments.
func Call(what string, args ...any) (string, error) {
	js := make([]string, len(args))
	for i, a := range args {
		b, err := json.Marshal(a)
		if err != nil {
			return "", err
		}
		// As a text that the page parses, so that nothing in it can be code.
		quoted, _ := json.Marshal(string(b))
		js[i] = "JSON.parse(" + string(quoted) + ")"
	}
	return "nabu." + what + "(" + strings.Join(js, ", ") + ")", nil
}

// Player is the script that shows materials in a web page. It works with every style.
func (e *Engine) Player() (string, error) {
	return e.build(nil, `export * from 'nabu:packages/player/src/index.ts';`, api.FormatESModule, true)
}

// ready gets the style of a script ready, with its kits and its language. The JSON is a text that the page parses, so that nothing in it can be code.
func (d dressed) ready() string {
	quoted, _ := json.Marshal(d.extra)
	return "{ const { kits, ...rest } = JSON.parse(" + string(quoted) + "); dress(kit.style, { ...rest, kit: join(kits) }); }"
}

// Script is a style as a module, for the player.
func (e *Engine) Script(ctx context.Context, look Look) (string, map[string][]byte, error) {
	pack, err := e.dress(ctx, look)
	if err != nil {
		return "", nil, err
	}
	fonts, err := Fonts(pack)
	if err != nil {
		return "", nil, err
	}
	js, err := e.build(pack, `import { kit } from 'pack:src/kit.js'; import { dress, join } from 'nabu:packages/engine/src/kits.ts'; `+pack.ready()+` export { kit };`, api.FormatESModule, true)
	return js, fonts, err
}

// Talk is a deck with everything it needs, as one script for one page. All three arguments are JSON.
func (e *Engine) Talk(ctx context.Context, look Look, scenes, words, decks any) (script, faced, namespace string, err error) {
	pack, err := e.dress(ctx, look)
	if err != nil {
		return "", "", "", err
	}
	var about struct{ Namespace string }
	b, err := fs.ReadFile(pack, "pack.json")
	if err == nil {
		err = json.Unmarshal(b, &about)
	}
	if err != nil {
		return "", "", "", err
	}
	var parts []any
	for _, x := range []any{about.Namespace, scenes, words, decks} {
		b, err := json.Marshal(x)
		if err != nil {
			return "", "", "", err
		}
		parts = append(parts, string(b))
	}
	if faced, err = faces(pack); err != nil {
		return "", "", "", err
	}
	script, err = e.build(pack, fmt.Sprintf(`import { kit } from 'pack:src/kit.js'; import { connect } from 'nabu:packages/engine/src/index.ts'; import { dress, join } from 'nabu:packages/engine/src/kits.ts';
`+strings.ReplaceAll(pack.ready(), "%", "%%")+`
window[%s] = connect(kit, %s, %s, %s, false);`, parts...), api.FormatIIFE, true)
	return script, faced, about.Namespace, err
}

// stamp changes when a file on disk does, so that a style can be edited while the server runs.
func (e *Engine) stamp(pack fs.FS) string {
	var newest time.Time
	n := 0
	for _, f := range []fs.FS{pack, e.source} {
		fs.WalkDir(f, ".", func(p string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				if d != nil && (d.Name() == "node_modules" || d.Name() == ".git" || d.Name() == "dist") {
					return fs.SkipDir
				}
				return nil
			}
			if i, err := d.Info(); err == nil {
				n++
				if i.ModTime().After(newest) {
					newest = i.ModTime()
				}
			}
			return nil
		})
	}
	return fmt.Sprint(n, newest.UnixNano())
}

// bundle joins the engine, a style and the host into one script for the page.
func (e *Engine) bundle(pack dressed) (string, error) {
	quote := func(f fs.FS, name string) (string, error) {
		b, err := fs.ReadFile(f, name)
		if err != nil {
			return "", err
		}
		q, err := json.Marshal(string(b))
		return string(q), err
	}
	var parts []any
	for _, x := range []struct {
		from fs.FS
		name string
	}{
		{pack, "pack.json"}, {pack, "tokens.json"}, {pack, "src/kit.css"},
		{e.source, "packages/engine/schema/scene.json"}, {e.source, "packages/engine/schema/board.json"}, {e.source, "packages/engine/schema/deck.json"}, {e.source, "packages/engine/schema/kit.json"},
		{pack, "guide.md"},
	} {
		q, err := quote(x.from, x.name)
		if err != nil {
			return "", fmt.Errorf("the style is not complete: %w", err)
		}
		parts = append(parts, q)
	}
	faces, err := faces(pack)
	if err != nil {
		return "", err
	}
	inside, _ := json.Marshal(faces)
	extra, _ := json.Marshal(pack.extra)
	stage, err := fs.ReadFile(e.source, "apps/site/src/stage.js")
	if err != nil {
		return "", err
	}
	entry := fmt.Sprintf(`import { kit } from 'pack:src/kit.js'; import { host } from 'nabu:apps/host/src/host.ts';
window.nabu = host(kit, JSON.parse(%s), %s, %s, { scene: JSON.parse(%s), board: JSON.parse(%s), deck: JSON.parse(%s), kit: JSON.parse(%s) }, %s, %s, () => { %s }, JSON.parse(%s));`, append(parts, string(inside), string(stage), string(extra))...)
	return e.build(pack, entry, api.FormatIIFE, false)
}

// Fonts are the files in a style's fonts folder. A style without one gets its fonts from the web.
func Fonts(pack fs.FS) (map[string][]byte, error) {
	names, err := fs.Glob(pack, "fonts/*")
	if err != nil {
		return nil, err
	}
	out := map[string][]byte{}
	for _, n := range names {
		if out[path.Base(n)], err = fs.ReadFile(pack, n); err != nil {
			return nil, err
		}
	}
	return out, nil
}

var fontFile = regexp.MustCompile(`url\(([\w.-]+\.woff2)\)`)

// faces is the style sheet of the fonts with the fonts inside it.
func faces(pack fs.FS) (string, error) {
	files, err := Fonts(pack)
	if err != nil {
		return "", err
	}
	return fontFile.ReplaceAllStringFunc(string(files["fonts.css"]), func(m string) string {
		return "url(data:font/woff2;base64," + base64.StdEncoding.EncodeToString(files[fontFile.FindStringSubmatch(m)[1]]) + ")"
	}), nil
}

// build joins modules into one script. An entry can import from nabu: and pack:.
func (e *Engine) build(pack fs.FS, entry string, format api.Format, small bool) (string, error) {
	files := map[string]fs.FS{"nabu": e.source, "pack": pack}
	r := api.Build(api.BuildOptions{
		Stdin: &api.StdinOptions{Contents: entry, Loader: api.LoaderJS}, Bundle: true, Format: format, Target: api.ES2022, Charset: api.CharsetUTF8, LogLevel: api.LogLevelSilent,
		MinifyWhitespace: small, MinifyIdentifiers: small, MinifySyntax: small,
		Plugins: []api.Plugin{{Name: "nabu", Setup: func(b api.PluginBuild) {
			b.OnResolve(api.OnResolveOptions{Filter: `.*`}, func(a api.OnResolveArgs) (api.OnResolveResult, error) {
				if rest, ok := strings.CutPrefix(a.Path, "nabu/engine/"); ok {
					return api.OnResolveResult{Path: "packages/engine/src/" + rest, Namespace: "nabu"}, nil
				}
				if ns, rest, ok := strings.Cut(a.Path, ":"); ok && files[ns] != nil {
					return api.OnResolveResult{Path: rest, Namespace: ns}, nil
				}
				if strings.HasPrefix(a.Path, ".") {
					return api.OnResolveResult{Path: path.Join(path.Dir(a.Importer), a.Path), Namespace: a.Namespace}, nil
				}
				return api.OnResolveResult{}, fmt.Errorf("a style can only import its own files and nabu/engine, not %s", a.Path)
			})
			for ns, f := range files {
				b.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: ns}, func(a api.OnLoadArgs) (api.OnLoadResult, error) {
					text, err := fs.ReadFile(f, a.Path)
					s, loader := string(text), api.LoaderJS
					if strings.HasSuffix(a.Path, ".ts") {
						loader = api.LoaderTS
					} else if strings.HasSuffix(a.Path, ".css") {
						loader = api.LoaderText
					}
					return api.OnLoadResult{Contents: &s, Loader: loader}, err
				})
			}
		}}},
	})
	if len(r.Errors) > 0 {
		m := r.Errors[0]
		at := ""
		if m.Location != nil {
			at = fmt.Sprintf(" (%s:%d)", m.Location.File, m.Location.Line)
		}
		return "", fmt.Errorf("the style can't be built: %s%s", m.Text, at)
	}
	return string(r.OutputFiles[0].Contents), nil
}
