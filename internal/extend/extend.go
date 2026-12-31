// Package extend reads the extensions in the settings of a server, and says what there is with them: kits, styles, sets of figures, kinds of document and exports.
// docs/decisions/0014-extensions.md says why it is like this.
package extend

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/api"
)

// Format is the version of extension.json and of what its code gets and gives.
const Format = 4

// Entry is one extension in the settings.
type Entry struct {
	From    string          `json:"from"`              // its folder, from where the settings are, or the address of a tar.gz
	Version string          `json:"version,omitempty"` // of one from an address, which has to be this one
	Sum     string          `json:"sha256,omitempty"`  // and so does its content
	Options json.RawMessage `json:"options,omitempty"` // for the extension, as they are
}

// Extension is what extension.json says.
type Extension struct {
	Nabu     int      `json:"nabu"`
	ID       string   `json:"id"`
	Title    string   `json:"title"`
	About    string   `json:"about"`
	Version  string   `json:"version"`
	By       string   `json:"by"`
	Licence  string   `json:"licence"`
	Home     string   `json:"home"`
	Checks   []string `json:"checks"` // the kinds it has rules for, besides its own
	Kinds    []Kind   `json:"kinds"`
	Exports  []Export `json:"exports"`
	Replaces []string `json:"replaces"` // of what Nabu has: kit/software, style/clean, figures/maths, export/video

	files   fs.FS
	options json.RawMessage
}

// Kind is a kind of document.
type Kind struct {
	ID    string   `json:"id"`
	Title string   `json:"title"`
	About string   `json:"about"`
	Uses  []string `json:"uses"` // where the names of other documents are in it: /words/*/scene
	With  []string `json:"with"` // what its check needs too: style

	Drawn bool       `json:"-"` // Nabu can draw it, and others can show it
	By    *Extension `json:"-"` // nil is Nabu
}

// Export is a kind of files.
type Export struct {
	ID    string   `json:"id"`
	Title string   `json:"title"`
	About string   `json:"about"`
	Of    []string `json:"of"`   // the kinds it is made from; none is all
	With  []string `json:"with"` // what it needs too: material

	Many bool       `json:"-"` // of any number of documents, and not of one
	By   *Extension `json:"-"`
}

// Set is everything there is, with the extensions in order.
type Set struct {
	Extensions []*Extension
	Kinds      []Kind
	Exports    []Export
	Run        Runner        // set by whoever has the engine
	Wait       time.Duration // for a check
}

// New is Nabu without extensions. What it brings itself is in the same lists.
func New() *Set {
	return &Set{
		Wait:  10 * time.Second,
		Kinds: []Kind{{ID: "scene", Title: "Scene", Drawn: true}, {ID: "board", Title: "Board", Drawn: true}, {ID: "deck", Title: "Deck", Uses: []string{"/slides/*/scene"}}},
		Exports: []Export{
			{ID: "material", Title: "Material", Of: []string{"scene", "board", "deck"}, Many: true}, {ID: "slides", Title: "Slides", Of: []string{"deck"}}, {ID: "video", Title: "Video", Of: []string{"scene", "board", "deck"}},
			{ID: "card", Title: "Card", Of: []string{"deck"}}, {ID: "article", Title: "Article", Of: []string{"scene", "board", "deck"}, Many: true}, {ID: "all", Title: "Article, slides, videos and card", Of: []string{"scene", "board", "deck"}, Many: true},
		},
	}
}

var name = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)

func strict(b []byte, into any) error {
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	return d.Decode(into)
}

// Load reads the settings. Everything that is wrong in them is found here, so that a server with a mistake doesn't start.
// builtin are Nabu's own files, to know what it has.
func Load(file string, builtin fs.FS) (*Set, error) {
	all, err := entries(file)
	if err != nil {
		return nil, err
	}
	s, brings := New(), map[string]string{}
	for _, e := range all {
		dir := e.From
		if e.far() {
			if err := e.sure(); err != nil {
				return nil, fmt.Errorf("the extension in %s: %w", e.From, err)
			}
			if dir = e.place(file); !is(dir) {
				return nil, fmt.Errorf("the extension in %s is not here yet. Get it with: nabu-server -config %s -fetch", e.From, file)
			}
		} else if !filepath.IsAbs(dir) {
			dir = filepath.Join(filepath.Dir(file), dir)
		}
		x, err := read(dir, e)
		if err != nil {
			return nil, fmt.Errorf("the extension in %s: %w", e.From, err)
		}
		if err := s.add(x, builtin, brings); err != nil {
			return nil, fmt.Errorf("the extension %s: %w", x.ID, err)
		}
	}
	for _, x := range s.Extensions { // at the end, because one can be about the kinds of another
		for _, e := range x.Exports {
			if err := s.known(e.Of); err != nil {
				return nil, fmt.Errorf("the extension %s: the export %s: %w", x.ID, e.ID, err)
			}
		}
		if err := s.known(x.Checks); err != nil {
			return nil, fmt.Errorf("the extension %s: checks: %w", x.ID, err)
		}
	}
	return s, nil
}

// entries are the extensions in the settings, as they are written.
func entries(file string) ([]Entry, error) {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil, err
	}
	var settings struct {
		Schema     string  `json:"$schema"`
		Extensions []Entry `json:"extensions"`
	}
	if err := strict(b, &settings); err != nil {
		return nil, fmt.Errorf("%s can't be read: %w", file, err)
	}
	return settings.Extensions, nil
}

func is(file string) bool { _, err := os.Stat(file); return err == nil }

func read(dir string, e Entry) (*Extension, error) {
	if e.From == "" {
		return nil, errors.New("from is its folder, and it is missing")
	}
	b, err := os.ReadFile(filepath.Join(dir, "extension.json"))
	if err != nil {
		return nil, err
	}
	var about struct{ Nabu int }
	if err := json.Unmarshal(b, &about); err != nil {
		return nil, fmt.Errorf("extension.json can't be read: %w", err)
	}
	if about.Nabu != Format { // before the rest, which may be written in another way
		return nil, fmt.Errorf("extension.json is for version %d of extensions, and this Nabu has %d", about.Nabu, Format)
	}
	x := &Extension{}
	if err := strict(b, x); err != nil {
		return nil, fmt.Errorf("extension.json can't be read: %w", err)
	}
	x.files, x.options = os.DirFS(dir), e.Options
	if len(x.options) == 0 {
		x.options = json.RawMessage("{}")
	}
	switch {
	case !name.MatchString(x.ID):
		return nil, errors.New("id has small letters, numbers and dashes")
	case x.Title == "" || x.Version == "":
		return nil, errors.New("title and version are missing")
	}
	if _, err := fs.Stat(x.files, "extension.js"); len(x.Has()) > 0 && err != nil {
		return nil, errors.New("it needs its code in extension.js, for what it checks and exports")
	}
	return x, nil
}

func (s *Set) add(x *Extension, builtin fs.FS, brings map[string]string) error {
	if slices.ContainsFunc(s.Extensions, func(o *Extension) bool { return o.ID == x.ID }) {
		return errors.New("it is there twice")
	}
	var mine []string
	for i, k := range x.Kinds {
		if !name.MatchString(k.ID) {
			return fmt.Errorf("the kind %q needs a name with small letters, numbers and dashes", k.ID)
		}
		if k.ID == "kit" || k.ID == "project" || s.has("kind/"+k.ID, builtin) {
			return fmt.Errorf("kind/%s is Nabu's, and can't be replaced", k.ID)
		}
		if err := only(k.With, "style"); err != nil {
			return fmt.Errorf("the kind %s: %w", k.ID, err)
		}
		format, err := fs.ReadFile(x.files, "kinds/"+k.ID+".json")
		if err != nil || !json.Valid(format) {
			return fmt.Errorf("the kind %s needs its format, a JSON Schema, in kinds/%s.json", k.ID, k.ID)
		}
		x.Kinds[i].By, mine = x, append(mine, "kind/"+k.ID)
	}
	for i, e := range x.Exports {
		if !name.MatchString(e.ID) {
			return fmt.Errorf("the export %q needs a name with small letters, numbers and dashes", e.ID)
		}
		if err := only(e.With, "material", "style"); err != nil {
			return fmt.Errorf("the export %s: %w", e.ID, err)
		}
		x.Exports[i].By, mine = x, append(mine, "export/"+e.ID)
	}
	kits, _ := fs.Glob(x.files, "kits/*.json")
	for _, f := range kits {
		mine = append(mine, "kit/"+strings.TrimSuffix(path.Base(f), ".json"))
	}
	styles, _ := fs.Glob(x.files, "packs/*/pack.json")
	for _, f := range styles {
		mine = append(mine, "style/"+path.Base(path.Dir(f)))
	}
	sets, _ := fs.Glob(x.files, "figures/*/set.json")
	for _, f := range sets {
		mine = append(mine, "figures/"+path.Base(path.Dir(f)))
	}
	for _, m := range mine {
		if by := brings[m]; by != "" {
			return fmt.Errorf("both %s and %s bring %s, so only one of them can be here", by, x.ID, m)
		}
		ours, says := s.has(m, builtin), slices.Contains(x.Replaces, m)
		if ours && !says {
			return fmt.Errorf("Nabu has %s already. To take its place, extension.json says so: \"replaces\": [%q]", m, m)
		}
		brings[m] = x.ID
	}
	for _, r := range x.Replaces {
		if !slices.Contains(mine, r) || !s.has(r, builtin) {
			return fmt.Errorf("it says that it replaces %s, and either Nabu has none or the extension brings none", r)
		}
	}
	s.Exports = slices.DeleteFunc(s.Exports, func(e Export) bool { return slices.Contains(x.Replaces, "export/"+e.ID) })
	s.Extensions, s.Kinds, s.Exports = append(s.Extensions, x), append(s.Kinds, x.Kinds...), append(s.Exports, x.Exports...)
	return nil
}

func only(all []string, some ...string) error {
	for _, a := range all {
		if !slices.Contains(some, a) {
			return fmt.Errorf("with can have %s, not %s", strings.Join(some, " and "), a)
		}
	}
	return nil
}

// has says if Nabu brings something itself.
func (s *Set) has(what string, builtin fs.FS) bool {
	kind, id, _ := strings.Cut(what, "/")
	there := func(f string) bool { _, err := fs.Stat(builtin, f); return err == nil }
	switch kind {
	case "kit":
		return there("kits/" + id + ".json")
	case "style":
		return there("packs/" + id + "/pack.json")
	case "figures":
		return there("figures/" + id + "/set.json")
	case "export":
		return slices.ContainsFunc(s.Exports, func(e Export) bool { return e.ID == id && e.By == nil })
	}
	return slices.ContainsFunc(s.Kinds, func(k Kind) bool { return k.ID == id && k.By == nil })
}

func (s *Set) known(kinds []string) error {
	for _, id := range kinds {
		if _, ok := s.Kind(id); !ok && id != "kit" {
			return fmt.Errorf("there is no kind called %s. There is: %s", id, strings.Join(s.Names(), ", "))
		}
	}
	return nil
}

// Names are those of the kinds of document.
func (s *Set) Names() (out []string) {
	for _, k := range s.Kinds {
		out = append(out, k.ID)
	}
	return out
}

func (s *Set) Kind(id string) (Kind, bool) {
	i := slices.IndexFunc(s.Kinds, func(k Kind) bool { return k.ID == id })
	if i < 0 {
		return Kind{}, false
	}
	return s.Kinds[i], true
}

func (s *Set) Export(id string) (Export, bool) {
	i := slices.IndexFunc(s.Exports, func(e Export) bool { return e.ID == id })
	if i < 0 {
		return Export{}, false
	}
	return s.Exports[i], true
}

// KindOf says what kind a document is. One of an extension says it in "kind"; Nabu's own are known by what they have. A kit is a kit.
func (s *Set) KindOf(content json.RawMessage) string {
	var d struct {
		Kind, Slides, Items, Base json.RawMessage
	}
	json.Unmarshal(content, &d)
	var said string
	switch {
	case json.Unmarshal(d.Kind, &said) == nil && said != "":
		return said
	case d.Base != nil:
		return "kit"
	case d.Slides != nil:
		return "deck"
	case d.Items != nil:
		return "board"
	}
	return "scene"
}

// Files are what the extensions bring as folders: kits/, packs/ and figures/.
func (s *Set) Files() (out []fs.FS) {
	for _, x := range s.Extensions {
		out = append(out, x.files)
	}
	return out
}

// File gives a file of a kind: its format, its guide or an example.
func (k Kind) File(ending string) []byte {
	b, _ := fs.ReadFile(k.By.files, "kinds/"+k.ID+ending)
	return b
}

// Needs lists the documents that one of this kind uses, each once.
func (k Kind) Needs(content json.RawMessage) (out []string) {
	if len(k.Uses) == 0 {
		return nil
	}
	var d any
	json.Unmarshal(content, &d)
	var walk func(v any, steps []string)
	walk = func(v any, steps []string) {
		if len(steps) == 0 {
			if id, ok := v.(string); ok && id != "" && !slices.Contains(out, id) {
				out = append(out, id)
			}
			return
		}
		switch v := v.(type) {
		case map[string]any:
			walk(v[steps[0]], steps[1:])
		case []any:
			if steps[0] == "*" {
				for _, x := range v {
					walk(x, steps[1:])
				}
			}
		}
	}
	for _, p := range k.Uses {
		walk(d, strings.Split(strings.TrimPrefix(p, "/"), "/"))
	}
	return out
}

// List is what a request can know about the extensions. Its options are not in it.
func (s *Set) List() []api.Extension {
	out := []api.Extension{}
	for _, x := range s.Extensions {
		a := api.Extension{ID: x.ID, Title: x.Title, About: x.About, Version: x.Version, By: x.By, Licence: x.Licence, Home: x.Home, Checks: x.Checks, Replaces: x.Replaces}
		for _, k := range x.Kinds {
			a.Kinds = append(a.Kinds, api.Brought{ID: k.ID, Title: k.Title, About: k.About})
		}
		for _, e := range x.Exports {
			a.Exports = append(a.Exports, api.Brought{ID: e.ID, Title: e.Title, About: e.About, Of: e.Of})
		}
		kits, _ := fs.Glob(x.files, "kits/*.json")
		for _, f := range kits {
			a.Kits = append(a.Kits, strings.TrimSuffix(path.Base(f), ".json"))
		}
		styles, _ := fs.Glob(x.files, "packs/*/pack.json")
		for _, f := range styles {
			a.Styles = append(a.Styles, path.Base(path.Dir(f)))
		}
		sets, _ := fs.Glob(x.files, "figures/*/set.json")
		for _, f := range sets {
			a.Figures = append(a.Figures, path.Base(path.Dir(f)))
		}
		out = append(out, a)
	}
	return out
}
