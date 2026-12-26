package server

import (
	"encoding/json"
	"errors"
	"io/fs"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/cli"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/store"
)

// later is Nabu after a change that never happened: in format 1, a scene had "tells" and a kit had "called", which are "alt" and "title" now.
type later struct {
	fs.FS
	changed fstest.MapFS
}

func (l later) Open(name string) (fs.File, error) {
	if l.changed[name] != nil {
		return l.changed.Open(name)
	}
	return l.FS.Open(name)
}

func swap(t *testing.T, text, old, new string) string {
	t.Helper()
	if !strings.Contains(text, old) {
		t.Fatalf("there is no %q to change", old)
	}
	return strings.ReplaceAll(text, old, new)
}

func nextNabu(t *testing.T) fs.FS {
	t.Helper()
	l := later{nabu.Files, fstest.MapFS{}}
	put := func(name, old, new string) {
		b, err := fs.ReadFile(nabu.Files, name)
		if err != nil {
			t.Fatal(err)
		}
		l.changed[name] = &fstest.MapFile{Data: []byte(swap(t, string(b), old, new))}
	}
	put("packages/engine/src/version.ts", "UPGRADES: Upgrade[] = []", `UPGRADES: Upgrade[] = [{ scene: ({ tells, ...d }) => ({ alt: tells, ...d }), kit: ({ called, ...d }) => ({ title: called, ...d }) }]`)
	put("packages/engine/schema/format.json", "1", "2")
	for _, kind := range []string{"scene", "board", "deck", "kit"} {
		put("packages/engine/schema/"+kind+".json", `"const": 1,`+"\n"+`     "description": "The format`, `"const": 2,`+"\n"+`     "description": "The format`)
	}
	return l
}

func object(t *testing.T, b json.RawMessage) map[string]any {
	t.Helper()
	var d map[string]any
	if err := json.Unmarshal(b, &d); err != nil {
		t.Fatalf("%v: %s", err, b)
	}
	return d
}

func refused(t *testing.T, err error, code string) {
	t.Helper()
	var known *api.Error
	if !errors.As(err, &known) || known.Code != code {
		t.Fatalf("got %v, want %s", err, code)
	}
}

const pondV1 = `{"id":"pond","called":"Pond","about":"A pond.","base":"clean","colours":{"rock":{"light":"#999999","use":"Stones."}},"parts":{"stone":{"name":"Stone","use":"A stone.","role":"rock","shapes":[{"kind":"circle","at":[0,0],"r":30,"fill":"rock"}]}}}`

// What was saved before a change of the format is still there after it: seen, changed, drawn and made into files.
func TestOldWorkIsBroughtUpToDate(t *testing.T) {
	ctx, data, folder := t.Context(), t.TempDir(), t.TempDir()
	db, err := store.Open(ctx, "", data)
	if err != nil {
		t.Fatal(err)
	}
	// As an older Nabu left it, one before documents had a number and one after.
	w := db.In(store.Default)
	if _, err := w.PutProject(ctx, api.Project{ID: "old", Title: "Old", Style: "clean", Lang: "en"}); err != nil {
		t.Fatal(err)
	}
	for id, number := range map[string]string{"first": "", "second": `"nabu":1,`} {
		old := `{` + number + `"id":"` + id + `","tells":"Two boxes","nodes":[{"id":"a","kind":"thing","at":[0,0],"label":"One"},{"id":"b","kind":"thing","at":[2,0],"label":"Two"}],"edges":[{"from":"a","to":"b","kind":"flows"}],"tall":{"at":{"a":[0,0],"b":[0,2]}}}`
		if _, err := w.Save(ctx, "old", api.Document{ID: id, Kind: "scene", About: "Two boxes", Content: json.RawMessage(old)}, 0); err != nil {
			t.Fatal(err)
		}
	}
	os.MkdirAll(filepath.Join(folder, "kits"), 0o755)
	if err := os.WriteFile(filepath.Join(folder, "kits/pond.json"), []byte(pondV1), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "kits/newer.json"), []byte(`{"nabu":3,"id":"newer","base":"clean"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	s := New(nextNabu(t), folder, data, db, storage(t), token, "test", extend.New())
	h := httptest.NewServer(s.Handler())
	t.Cleanup(func() { h.Close(); s.Close(); db.Close() })
	c := &api.Client{Base: h.URL, Token: token}

	d, err := c.Document(ctx, "old", "first", 0)
	if err != nil {
		t.Fatal(err)
	}
	if got := object(t, d.Content); got["nabu"] != 2.0 || got["alt"] != "Two boxes" || got["tells"] != nil {
		t.Errorf("read as %s", d.Content)
	}
	for _, id := range []string{"first", "second"} {
		a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Project: "old", Document: id}})
		if err != nil || !a.OK {
			t.Errorf("%s: %+v, %v", id, a, err)
		}
	}
	if _, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Project: "old", Document: "first"}, Format: "svg"}); err != nil {
		t.Error(err)
	}
	// A patch is made for what was read, not for what is in the database.
	if _, err := c.Save(ctx, "old", "first", api.SaveRequest{Base: 1, Patch: json.RawMessage(`[{"op":"replace","path":"/alt","value":"Two things"}]`)}); err != nil {
		t.Fatal(err)
	}
	if d, err = c.Document(ctx, "old", "first", 0); err != nil || object(t, d.Content)["alt"] != "Two things" || d.Revision != 2 {
		t.Errorf("%+v, %v", d, err)
	}
	// Somebody sends an old file. The answer has all of it in the new format, because a patch would be for that one.
	old := json.RawMessage(`{"id":"sent","tells":"A box","nodes":[{"id":"a","kind":"thing","label":"One"}]}`)
	a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: old}})
	if err != nil || !a.OK || a.Upgraded != 1 || len(a.Scene) == 0 || object(t, a.Scene)["alt"] != "A box" {
		t.Errorf("%+v %s, %v", a, a.Scene, err)
	}
	r, err := c.Save(ctx, "old", "sent", api.SaveRequest{Content: old})
	if err != nil || r.Upgraded != 1 {
		t.Errorf("%+v, %v", r, err)
	}
	// The command writes the file again, and then it is like any other.
	file := filepath.Join(folder, "sent.json")
	if err := os.WriteFile(file, old, 0o644); err != nil {
		t.Fatal(err)
	}
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	var out strings.Builder
	if code := cli.Run(ctx, "test", []string{"check", "-style", "clean", "-fix", file}, nil, &out, &out); code != 0 || !strings.Contains(out.String(), "format 1") {
		t.Errorf("%d: %s", code, &out)
	}
	if b, err := os.ReadFile(file); err != nil || object(t, b)["alt"] != "A box" || object(t, b)["nabu"] != 2.0 {
		t.Errorf("%s, %v", b, err)
	}
	// Kits too: in a folder, and in a request.
	if k, err := c.Kit(ctx, "pond", 0); err != nil || object(t, k.Content)["title"] != "Pond" {
		t.Errorf("%s, %v", k.Content, err)
	}
	if _, err := c.Kit(ctx, "newer", 0); err == nil {
		t.Error("a kit of a newer Nabu was read")
	} else {
		refused(t, err, "newer-format")
	}
	stone := json.RawMessage(`{"nabu":2,"id":"stone","alt":"A stone","nodes":[{"id":"a","kind":"stone"}]}`)
	for _, w := range []api.Which{{Style: "clean,pond", Scene: stone}, {Style: "clean,lake", Scene: stone, Kits: []json.RawMessage{json.RawMessage(strings.Replace(pondV1, `"pond"`, `"lake"`, 1))}}} {
		if a, err := c.Check(ctx, api.CheckRequest{Which: w}); err != nil || !a.OK || a.Upgraded != 0 {
			t.Errorf("%s: %+v, %v", w.Style, a, err)
		}
	}
}

// Everything that is kept says its format, also when whoever wrote it did not. A newer one is refused before it is misread.
func TestDocumentsSayTheirFormat(t *testing.T) {
	_, c := start(t)
	ctx := t.Context()
	if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"}); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Save(ctx, "p", "one", api.SaveRequest{Content: json.RawMessage(`{"id":"one","alt":"A box","nodes":[{"id":"a","kind":"thing"}]}`)}); err != nil {
		t.Fatal(err)
	}
	if d, err := c.Document(ctx, "p", "one", 0); err != nil || object(t, d.Content)["nabu"] != 1.0 {
		t.Errorf("%s, %v", d.Content, err)
	}
	newer := json.RawMessage(`{"nabu":2,"id":"one","words":"in a way nobody knows yet","nodes":[]}`)
	_, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: newer}})
	refused(t, err, "newer-format")
	_, err = c.Save(ctx, "p", "one", api.SaveRequest{Base: 1, Content: newer})
	refused(t, err, "newer-format")
	if _, err := c.Save(ctx, "p", "one", api.SaveRequest{Base: 1, Content: json.RawMessage(` null `)}); err == nil {
		t.Error("nothing was saved as a document")
	}
	a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: json.RawMessage(`{"nabu":"one","id":"one","alt":"A box","nodes":[{"id":"a","kind":"thing"}]}`)}})
	if err != nil || len(a.Problems) != 1 || a.Problems[0].Path != "/nabu" {
		t.Errorf("%+v, %v", a, err)
	}
}
