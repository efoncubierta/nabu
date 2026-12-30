// Package engine runs Nabu's engine, which is TypeScript, in a page of headless Chrome.
package engine

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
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

// Look is what something is drawn with: a style with any kits and sets of figures on it, and the language of its words. The engine knows of no
// place where kits are kept, so every kit that the name says is in Kits. One with a revision is called garden@3.
type Look struct {
	Style, Lang string
	Kits        []nabuapi.Kit
}

// Name is one of the names in a look. Revision is 0 if it says none.
type Name struct {
	ID       string
	Revision int
}

// Names reads the name of a look, such as clean,software,business@2,maths.
func Names(look string) (all []Name, err error) {
	for _, name := range strings.Split(look, ",") {
		id, rev, pinned := strings.Cut(strings.TrimSpace(name), "@")
		n := Name{ID: id}
		if pinned {
			if n.Revision, err = strconv.Atoi(rev); err != nil || n.Revision < 1 {
				return nil, &nabuapi.Error{Status: 400, Code: "bad-name", Message: strings.TrimSpace(name) + " is not a kit and its revision, such as garden@3"}
			}
		}
		if slices.ContainsFunc(all, func(o Name) bool { return o.ID == id }) {
			return nil, &nabuapi.Error{Status: 400, Code: "bad-name", Message: id + " is there twice"}
		}
		all = append(all, n)
	}
	return all, nil
}

// Engine answers questions about scenes. It opens Chrome at the first one, and a page for each style.
type Engine struct {
	source fs.FS   // Nabu's own files
	roots  []fs.FS // where styles are looked for, in packs/, and sets of figures, in figures/: the folder it works on, the extensions, and Nabu
	limit  time.Duration
	room   chan struct{} // for the questions that are being answered at once

	mu     sync.Mutex
	chrome *chrome.Chrome
	pages  map[string]*page
}

type page struct {
	busy  chan struct{} // one question at a time
	tab   *chrome.Tab
	stamp string
	used  time.Time
	users int // who has it or waits for it, under the lock of the engine
}

// Pages that stay open for the next question, and questions at once. Every kit in every language has its own page.
const most = 8

// New makes an engine with Nabu's files and a folder, whose packs/ and figures/ may have more styles and sets, and so may other folders.
func New(source fs.FS, folder string, more ...fs.FS) *Engine {
	return &Engine{source: source, roots: append(append([]fs.FS{os.DirFS(folder)}, more...), source), limit: Limit, room: make(chan struct{}, most), pages: map[string]*page{}}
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

// pack finds a style's folder, in the first place that has it.
func (e *Engine) pack(name string) (fs.FS, error) {
	if named.MatchString(name) {
		for _, root := range e.roots {
			if in, err := fs.Sub(root, path.Join("packs", name)); err == nil {
				if _, err := fs.Stat(in, "pack.json"); err == nil {
					return in, nil
				}
			}
		}
	}
	all, _ := e.Styles()
	var names []string
	for _, s := range all {
		names = append(names, s.Name)
	}
	if name == "" {
		return nil, &nabuapi.Error{Status: 400, Code: "no-style", Message: "say which style: " + strings.Join(names, ", ")}
	}
	return nil, &nabuapi.Error{Status: 404, Code: "no-such-style", Message: fmt.Sprintf("there is no style called %s. There is: %s", name, strings.Join(names, ", "))}
}

// Styles lists the styles there are.
func (e *Engine) Styles() ([]nabuapi.Style, error) {
	out := []nabuapi.Style{}
	for i, root := range e.roots {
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
				out = append(out, nabuapi.Style{Name: name, Title: about.Title, About: about.About, BuiltIn: i == len(e.roots)-1})
			}
		}
	}
	return out, nil
}

// set is a set of figures: a folder in figures/ with set.json, the format of its figures, its guide and its code.
type set struct {
	fs.FS
	nabuapi.FigureSet
}

func (s set) at() string { return "figures-" + s.Name }

// sets are all there are, each from the first place that has it.
func (e *Engine) sets() ([]set, error) {
	var out []set
	for i, root := range e.roots {
		files, err := fs.Glob(root, "figures/*/set.json")
		if err != nil {
			return nil, err
		}
		for _, f := range files {
			name := path.Base(path.Dir(f))
			if !named.MatchString(name) || slices.ContainsFunc(out, func(s set) bool { return s.Name == name }) {
				continue
			}
			b, err := fs.ReadFile(root, f)
			if err != nil {
				return nil, err
			}
			s := set{}
			if err := json.Unmarshal(b, &s.FigureSet); err != nil {
				return nil, fmt.Errorf("the set of figures %s: set.json can't be read: %w", name, err)
			}
			s.Name, s.BuiltIn = name, i == len(e.roots)-1
			if s.FS, err = fs.Sub(root, path.Dir(f)); err != nil {
				return nil, err
			}
			out = append(out, s)
		}
	}
	return out, nil
}

// Figures lists the sets of figures there are.
func (e *Engine) Figures() ([]nabuapi.FigureSet, error) {
	all, err := e.sets()
	out := []nabuapi.FigureSet{}
	for _, s := range all {
		out = append(out, s.FigureSet)
	}
	return out, err
}

// IsSet says if there is a set of figures with this name.
func (e *Engine) IsSet(name string) bool {
	all, _ := e.sets()
	return slices.ContainsFunc(all, func(s set) bool { return s.Name == name })
}

// Guide says how to write the figures that a look has.
func (e *Engine) Guide(look Look) (string, error) {
	d, err := e.dress(look)
	if err != nil {
		return "", err
	}
	var out strings.Builder
	for _, s := range d.sets {
		if b, err := fs.ReadFile(s, "guide.md"); err == nil {
			out.WriteString("\n" + string(b))
		}
	}
	return out.String(), nil
}

// Example is a finished scene or board in a style, if it has one.
func (e *Engine) Example(ctx context.Context, style, kind string) json.RawMessage {
	pack, err := e.pack(style)
	if err != nil {
		return nil
	}
	b, err := fs.ReadFile(pack, "examples/"+kind+".json")
	if err != nil {
		return nil
	}
	if b, _, err = e.Current(ctx, b); err != nil {
		return nil
	}
	return b
}

// dressed is a style with everything a page needs to know.
type dressed struct {
	fs.FS
	name  string // each kit with its revision
	sets  []set  // of figures, that the look asks for
	more  []set  // and those that it could ask for besides
	extra string // the kits, the language and the style's own translations, as JSON
}

// dress puts a style, its kits and its sets of figures together. Without a style, it is the one the first kit was made with.
func (e *Engine) dress(look Look) (d dressed, err error) {
	all, err := Names(look.Style)
	if err != nil {
		return d, err
	}
	sets, err := e.sets()
	if err != nil {
		return d, err
	}
	var names []string
	kits := []json.RawMessage{}
	for i, name := range all {
		if name.Revision == 0 {
			// A kit always has a revision once it is in a project, so a name without one is of the set, also if somebody has a kit called the same.
			if at := slices.IndexFunc(sets, func(s set) bool { return s.Name == name.ID }); at >= 0 {
				if i == 0 {
					return d, &nabuapi.Error{Status: 400, Code: "bad-name", Message: name.ID + " is a set of figures, and a style comes first: <style>," + name.ID}
				}
				names, d.sets = append(names, name.ID), append(d.sets, sets[at])
				continue
			}
			f, missing := e.pack(name.ID)
			if i == 0 && missing == nil {
				d.FS, names = f, append(names, name.ID)
				continue
			}
			if missing == nil {
				return d, &nabuapi.Error{Status: 400, Code: "bad-name", Message: name.ID + " is a style, and there can only be one, which comes first. The rest are kits and sets of figures"}
			}
		}
		at := slices.IndexFunc(look.Kits, func(k nabuapi.Kit) bool {
			return k.ID == name.ID && (name.Revision == 0 || k.Revision == name.Revision)
		})
		if at < 0 {
			_, err := e.pack(name.ID)
			return d, cmp.Or(err, error(&nabuapi.Error{Status: 404, Code: "no-such-style", Message: fmt.Sprintf("there is no revision %d of %s", name.Revision, name.ID)}))
		}
		k := look.Kits[at]
		if i == 0 {
			if d.FS, err = e.pack(k.Base); err != nil {
				return d, err
			}
		}
		if k.Revision > 0 {
			name.ID = fmt.Sprintf("%s@%d", name.ID, k.Revision)
		}
		names, kits = append(names, name.ID), append(kits, k.Content)
	}
	for _, s := range sets {
		if !slices.ContainsFunc(d.sets, func(o set) bool { return o.Name == s.Name }) {
			d.more = append(d.more, s)
		}
	}
	extra := map[string]any{"lang": cmp.Or(look.Lang, "en"), "kits": kits}
	if words, err := fs.ReadFile(d.FS, "words.json"); err == nil {
		extra["words"] = json.RawMessage(words)
	}
	b, err := json.Marshal(extra)
	d.name, d.extra = strings.Join(names, ","), string(b)
	return d, err
}

// Pin gives the name that will always look the same: each kit in it that was saved has its revision.
func (e *Engine) Pin(look Look) (string, error) {
	d, err := e.dress(look)
	return d.name, err
}

// IsStyle says if there is a style with this name, which a kit then can't have.
func (e *Engine) IsStyle(name string) bool { _, err := e.pack(name); return err == nil }

// take gives the page for a look, and forgets those that nobody has asked for the longest time.
func (e *Engine) take(key string) *page {
	e.mu.Lock()
	defer e.mu.Unlock()
	p := e.pages[key]
	if p == nil {
		p = &page{busy: make(chan struct{}, 1)}
		e.pages[key] = p
		var idle []string
		for k, p := range e.pages {
			if p.users == 0 && k != key {
				idle = append(idle, k)
			}
		}
		slices.SortFunc(idle, func(a, b string) int { return e.pages[b].used.Compare(e.pages[a].used) })
		for _, k := range idle[min(len(idle), most-1):] {
			if p := e.pages[k]; p.tab != nil {
				p.tab.Stop()
			}
			delete(e.pages, k)
		}
	}
	p.users++
	return p
}

func (e *Engine) leave(p *page) {
	e.mu.Lock()
	defer e.mu.Unlock()
	p.used = time.Now()
	p.users--
}

// Ask calls a function of apps/host/src/host.ts. Then, if there is one, runs before anybody else can use the page.
func (e *Engine) Ask(ctx context.Context, look Look, what string, out any, then func(context.Context, *chrome.Tab) error, args ...any) error {
	ctx, cancel := context.WithTimeoutCause(ctx, e.limit, &nabuapi.Error{Status: 422, Code: "too-slow", Message: fmt.Sprintf("the scene took more than %s to work out", e.limit)})
	defer cancel()
	pack, err := e.dress(look)
	if err != nil {
		return err
	}
	js, err := Call(what, args...)
	if err != nil {
		return err
	}
	// Two people can have a kit with the same name, so a page is known by what is in the kits.
	key := fmt.Sprintf("%s %x", pack.name, sha256.Sum256([]byte(pack.extra)))
	return e.in(ctx, key, e.stamp(pack.folders()...), func(ctx context.Context) (*chrome.Tab, error) { return e.open(ctx, pack) }, func(tab *chrome.Tab) error {
		err := tab.Eval(ctx, js, out)
		if err == nil && then != nil {
			err = then(ctx, tab)
		}
		return err
	})
}

// in does something in the page with this key, which is opened if it is not there, or if its stamp was another one.
func (e *Engine) in(ctx context.Context, key, stamp string, open func(context.Context) (*chrome.Tab, error), do func(*chrome.Tab) error) (err error) {
	p := e.take(key)
	defer e.leave(p)
	for _, place := range []chan struct{}{p.busy, e.room} {
		select {
		case place <- struct{}{}:
			defer func() { <-place }()
		case <-ctx.Done():
			return context.Cause(ctx)
		}
	}
	if p.tab != nil {
		var there bool // its own code can have taken it somewhere else, or can be busy since the last answer
		soon, cancel := context.WithTimeout(ctx, 10*time.Second)
		err := p.tab.Eval(soon, "'nabu' in window", &there)
		cancel()
		if err != nil || !there || p.stamp != stamp {
			p.tab.Stop()
			p.tab = nil
		}
	}
	if p.tab == nil {
		if p.tab, err = open(ctx); err != nil {
			if ctx.Err() != nil {
				err = context.Cause(ctx)
			}
			return err
		}
		p.stamp = stamp
	}
	err = do(p.tab)
	if ctx.Err() != nil || errors.Is(err, chrome.ErrClosed) || errors.As(err, new(errStuck)) { // the page is stuck or gone, so the next question gets a new one
		p.tab.Stop()
		p.tab = nil
		if err == nil || ctx.Err() != nil {
			err = context.Cause(ctx)
		}
	}
	return err
}

// browser gives the one that is running, or starts it.
func (e *Engine) browser() (*chrome.Chrome, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.chrome != nil && e.chrome.Gone() {
		e.chrome.Close()
		e.chrome = nil
	}
	if e.chrome == nil {
		c, err := chrome.Start("")
		if err != nil {
			return nil, &nabuapi.Error{Status: 503, Code: "no-chrome", Message: err.Error()}
		}
		e.chrome = c
	}
	return e.chrome, nil
}

const loaded = `document.readyState === 'complete' && !!document.getElementById('stage')`

// blank is the address of an empty page with a policy.
func blank(policy string) string {
	return `data:text/html;charset=utf-8,<!doctype html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="` + policy + `"></head><body><div id="stage"></div></body></html>`
}

func (e *Engine) open(ctx context.Context, pack dressed) (*chrome.Tab, error) {
	script, err := e.bundle(pack)
	if err != nil {
		return nil, err
	}
	c, err := e.browser()
	if err != nil {
		return nil, err
	}
	// The page may load nothing, or only fonts if the style has none of its own. Whatever is in a scene can't call anybody.
	policy := "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src data:"
	if _, err := fs.Stat(pack, "fonts/fonts.css"); err != nil {
		policy = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data:; connect-src https://fonts.googleapis.com https://fonts.gstatic.com"
	}
	tab, err := c.Blank(ctx, blank(policy), chrome.Size{Width: 1280, Height: 720, Scale: 1})
	if err != nil {
		return nil, err
	}
	if err := tab.Until(ctx, loaded); err != nil {
		return nil, err
	}
	return tab, tab.Eval(ctx, script+"\ntrue", nil)
}

// Tabs opens pages of their own for a style, for work that takes long. Nobody waits for them. Stop each one after.
func (e *Engine) Tabs(ctx context.Context, look Look, n int) ([]*chrome.Tab, error) {
	pack, err := e.dress(look)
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

// from are the files that a script of this look can import, by the name before the colon.
func (d dressed) from() map[string]fs.FS {
	all := map[string]fs.FS{"pack": d.FS}
	for _, s := range d.sets {
		all[s.at()] = s
	}
	return all
}

// folders are where all of it comes from. A set that nobody asked for is there too, for what is said about it.
func (d dressed) folders() []fs.FS {
	all := []fs.FS{d.FS}
	for _, s := range slices.Concat(d.sets, d.more) {
		all = append(all, s)
	}
	return all
}

// brings imports the sets of figures, as set0, set1 and so on.
func (d dressed) brings() string {
	var js strings.Builder
	for i, s := range d.sets {
		fmt.Fprintf(&js, "import { set as set%d } from '%s:src/index.ts';\n", i, s.at())
	}
	return js.String()
}

// ready gets the style of a script ready, with its kits, its figures and its language. The JSON is a text that the page parses, so that nothing in it can be code.
func (d dressed) ready() string {
	var sets []string
	for i := range d.sets {
		sets = append(sets, fmt.Sprint("set", i))
	}
	quoted, _ := json.Marshal(d.extra)
	return "{ const { kits, ...rest } = JSON.parse(" + string(quoted) + "); dress(kit.style, { ...rest, kit: join(kits), figures: [" + strings.Join(sets, ", ") + "] }); }"
}

// Catalogue is the script of the page to look at what a server has. It has the player in it.
func (e *Engine) Catalogue() (string, error) {
	return e.build(nil, `import 'nabu:apps/site/src/catalogue.ts';`, api.FormatESModule, true)
}

// Script is a style as a module, for the player.
func (e *Engine) Script(ctx context.Context, look Look) (string, map[string][]byte, error) {
	pack, err := e.dress(look)
	if err != nil {
		return "", nil, err
	}
	fonts, err := Fonts(pack)
	if err != nil {
		return "", nil, err
	}
	js, err := e.build(pack.from(), pack.brings()+`import { kit } from 'pack:src/kit.js'; import { dress, join } from 'nabu:packages/engine/src/kits.ts'; `+pack.ready()+` export { kit };`, api.FormatESModule, true)
	return js, fonts, err
}

// Talk is a deck with everything it needs, as one script for one page. All three arguments are JSON.
func (e *Engine) Talk(ctx context.Context, look Look, scenes, words, decks any) (script, faced, namespace string, err error) {
	pack, err := e.dress(look)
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
	script, err = e.build(pack.from(), pack.brings()+fmt.Sprintf(`import { kit } from 'pack:src/kit.js'; import { connect } from 'nabu:packages/engine/src/index.ts'; import { dress, join } from 'nabu:packages/engine/src/kits.ts';
`+strings.ReplaceAll(pack.ready(), "%", "%%")+`
window[%s] = connect(kit, %s, %s, %s, false);`, parts...), api.FormatIIFE, true)
	return script, faced, about.Namespace, err
}

// stamp changes when a file on disk does, so that a style can be edited while the server runs.
func (e *Engine) stamp(own ...fs.FS) string {
	var newest time.Time
	n := 0
	for _, f := range append(own, e.source) {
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

// bundle joins the engine, a style, its figures and the host into one script for the page.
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
	// What each set says about itself, and for those of the look also its code and the format of its figures.
	var here []string
	for i, s := range pack.sets {
		schema, err := quote(s, "schema.json")
		if err != nil {
			return "", fmt.Errorf("the set of figures %s is not complete: %w", s.Name, err)
		}
		here = append(here, fmt.Sprintf("{ ...JSON.parse(%s), set: set%d, schema: JSON.parse(%s) }", s.about(), i, schema))
	}
	var more []string
	for _, s := range pack.more {
		more = append(more, "JSON.parse("+s.about()+")")
	}
	sets := "{ here: [" + strings.Join(here, ", ") + "], more: [" + strings.Join(more, ", ") + "] }"
	entry := pack.brings() + fmt.Sprintf(`import { kit } from 'pack:src/kit.js'; import { host } from 'nabu:apps/host/src/host.ts';
window.nabu = host(kit, JSON.parse(%s), %s, %s, { scene: JSON.parse(%s), board: JSON.parse(%s), deck: JSON.parse(%s), kit: JSON.parse(%s) }, %s, %s, () => { %s }, JSON.parse(%s), %s);`, append(parts, string(inside), string(stage), string(extra), sets)...)
	return e.build(pack.from(), entry, api.FormatIIFE, false)
}

// about is what a set says about itself, as a text in JavaScript.
func (s set) about() string {
	b, _ := json.Marshal(map[string]any{"id": s.Name, "title": s.Title, "about": s.About, "figures": s.FigureSet.Figures})
	q, _ := json.Marshal(string(b))
	return string(q)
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

// loaders say what an import gives. A text is its content.
var loaders = map[string]api.Loader{".ts": api.LoaderTS, ".json": api.LoaderJSON, ".css": api.LoaderText, ".txt": api.LoaderText, ".html": api.LoaderText, ".svg": api.LoaderText, ".md": api.LoaderText}

// public are the parts of Nabu that an extension can import, as in the library.
var public = map[string]string{"nabu": "packages/engine/src/public.ts", "nabu/player.css": "packages/engine/src/player.css", "nabu/slides.css": "packages/engine/src/slides.css"}

// build joins modules into one script. An entry can import from nabu: and from own, by their names.
func (e *Engine) build(own map[string]fs.FS, entry string, format api.Format, small bool) (string, error) {
	files := map[string]fs.FS{"nabu": e.source}
	extension := false // or a style with its figures
	for name, f := range own {
		files[name] = f
		if name == "extension" {
			extension = true
		}
	}
	r := api.Build(api.BuildOptions{
		Stdin: &api.StdinOptions{Contents: entry, Loader: api.LoaderJS}, Bundle: true, Format: format, Target: api.ES2022, Charset: api.CharsetUTF8, LogLevel: api.LogLevelSilent,
		MinifyWhitespace: small, MinifyIdentifiers: small, MinifySyntax: small,
		Plugins: []api.Plugin{{Name: "nabu", Setup: func(b api.PluginBuild) {
			b.OnResolve(api.OnResolveOptions{Filter: `.*`}, func(a api.OnResolveArgs) (api.OnResolveResult, error) {
				if rest, ok := strings.CutPrefix(a.Path, "nabu/engine/"); ok && !extension {
					return api.OnResolveResult{Path: "packages/engine/src/" + rest, Namespace: "nabu"}, nil
				}
				if ns, rest, ok := strings.Cut(a.Path, ":"); ok && files[ns] != nil {
					return api.OnResolveResult{Path: rest, Namespace: ns}, nil
				}
				if strings.HasPrefix(a.Path, ".") {
					return api.OnResolveResult{Path: path.Join(path.Dir(a.Importer), a.Path), Namespace: a.Namespace}, nil
				}
				if !extension {
					return api.OnResolveResult{}, fmt.Errorf("a style or a set of figures can only import its own files and nabu/engine, not %s", a.Path)
				}
				if public[a.Path] != "" {
					return api.OnResolveResult{Path: public[a.Path], Namespace: "nabu"}, nil
				}
				return api.OnResolveResult{}, fmt.Errorf("an extension can only import its own files and nabu, not %s", a.Path)
			})
			for ns, f := range files {
				b.OnLoad(api.OnLoadOptions{Filter: `.*`, Namespace: ns}, func(a api.OnLoadArgs) (api.OnLoadResult, error) {
					text, err := fs.ReadFile(f, a.Path)
					s, loader := string(text), loaders[path.Ext(a.Path)]
					if loader == api.LoaderNone {
						loader = api.LoaderJS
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
		return "", fmt.Errorf("the %s can't be built: %s%s", map[bool]string{false: "style", true: "extension"}[extension], m.Text, at)
	}
	return string(r.OutputFiles[0].Contents), nil
}
