package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// plot is a kit with one part, that nobody saved.
func plot(part string) json.RawMessage {
	return json.RawMessage(`{"id":"garden","title":"Garden","about":"For a garden.","base":"clean","parts":{"` + part + `":{"name":"` + part + `","role":"main","use":"It grows.","shapes":[{"kind":"circle","at":[0,0],"r":30,"fill":"main"}]}}}`)
}

func bed(part string) json.RawMessage {
	return json.RawMessage(`{"id":"bed","alt":"Two in a garden.","nodes":[{"id":"a","kind":"` + part + `","label":"One"},{"id":"b","kind":"` + part + `","label":"Two"}],"edges":[{"from":"a","to":"b","kind":"flows"}],"steps":[{"say":["They grow."]}]}`)
}

// A program with a store of its own sends everything, and Nabu keeps nothing.
func TestACompleteRequestNeedsNoStore(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	s := New(nabu.Files, t.TempDir(), t.TempDir(), nil, storage(t), token, "test", extend.New())
	h := httptest.NewServer(s.Handler())
	t.Cleanup(func() { h.Close(); s.Close() })
	c, ctx := &api.Client{Base: h.URL, Token: token}, t.Context()
	with := func(part string, kits ...json.RawMessage) api.Which {
		return api.Which{Style: "clean,garden", Scene: bed(part), Kits: kits}
	}

	if _, err := c.Check(ctx, api.CheckRequest{Which: with("rose")}); code(err) != "no-such-style" {
		t.Errorf("a kit that nobody sent: %v", err)
	}
	a, err := c.Check(ctx, api.CheckRequest{Which: with("rose", plot("rose")), Fix: true})
	if err != nil || !a.OK || !slices.Equal(a.Placed, []string{"a", "b"}) || !strings.Contains(string(a.Scene), `"at":[`) {
		t.Fatalf("a kit in the request: %+v %v", a, err)
	}
	// The next one can have another kit with the same name, and never sees the first.
	if a, err := c.Check(ctx, api.CheckRequest{Which: with("rose", plot("tulip"))}); err != nil || a.OK {
		t.Errorf("it was drawn with the kit of somebody else: %+v %v", a, err)
	}
	if p, err := c.Render(ctx, api.RenderRequest{Which: with("rose", plot("rose")), Format: "png", Theme: "light", Scale: 1}); err != nil || len(p.Data) == 0 {
		t.Errorf("no picture: %v", err)
	}
	if _, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: bed("task"), Kits: []json.RawMessage{plot("rose")}}}); code(err) != "bad-option" {
		t.Errorf("a kit that the style doesn't name was left out in silence: %v", err)
	}
	if _, err := c.Check(ctx, api.CheckRequest{Which: with("rose", json.RawMessage(`{"id":"garden","base":"clean","parts":7}`))}); code(err) != "cannot-draw" {
		t.Errorf("a broken kit: %v", err)
	}
	if how, err := c.Describe(ctx, api.StyleRequest{Style: "clean,garden", For: "scene", Kits: []json.RawMessage{plot("rose")}}); err != nil || !strings.Contains(string(how), `"rose"`) || !strings.Contains(string(how), `"how"`) {
		t.Errorf("what there is to draw with: %v", err)
	}

	deck := json.RawMessage(`{"id":"talk","title":"Talk","slides":[{"scene":"bed"},{"layout":"close","title":"The end"}]}`)
	which := api.Which{Style: "clean,garden", Scene: deck, Kits: []json.RawMessage{plot("rose")}}
	if a, err := c.Check(ctx, api.CheckRequest{Which: which}); err != nil || a.OK {
		t.Errorf("a deck without its scene: %+v %v", a, err)
	}
	which.Uses = []json.RawMessage{bed("rose")}
	if a, err := c.Check(ctx, api.CheckRequest{Which: which}); err != nil || !a.OK {
		t.Errorf("a deck with its scene: %+v %v", a, err)
	}

	q := api.FilesRequest{ExportRequest: api.ExportRequest{Kind: "slides", Documents: []string{"talk"}}, Style: "clean,garden", Contents: []json.RawMessage{deck, bed("rose")}, Kits: []json.RawMessage{plot("rose")}}
	e, err := c.Make(ctx, q)
	e = waited(t, c, e, err)
	if b, err := c.File(ctx, e.ID, "talk.html"); err != nil || !strings.Contains(string(b), "rose") || e.Until == "" {
		t.Errorf("slides: %+v %v", e, err)
	}
	if err := c.RemoveExport(ctx, e.ID); err != nil {
		t.Error(err)
	}
	if _, err := c.File(ctx, e.ID, "talk.html"); code(err) != "not-found" {
		t.Errorf("the files are still there: %v", err)
	}
	q.Kind, q.Documents = "material", nil
	e, err = c.Make(ctx, q)
	if e = waited(t, c, e, err); !slices.ContainsFunc(e.Files, func(f api.File) bool { return f.Path == "scenes/bed.json" }) {
		t.Errorf("a material: %+v", e.Files)
	}
	q.Contents = append(q.Contents, bed("rose"))
	if _, err := c.Make(ctx, q); code(err) != "bad-option" {
		t.Errorf("two with one name: %v", err)
	}

	for name, err := range map[string]error{
		"projects": second(c.Projects(ctx)), "a project": second(c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"})), "a kit": second(c.SaveKit(ctx, "garden", api.SaveRequest{Content: plot("rose")})),
		"a saved one": second(c.Check(ctx, api.CheckRequest{Which: api.Which{Project: "p", Document: "bed"}})), "workspaces": second(c.Workspaces(ctx)),
	} {
		if code(err) != "no-workspaces" {
			t.Errorf("%s without a store: %v", name, err)
		}
	}
	if kits, err := c.Kits(ctx); err != nil || len(kits) != 5 {
		t.Errorf("the kits that are installed: %v %v", kits, err)
	}
	if r, err := http.Get(h.URL + "/healthz"); err != nil || r.StatusCode != 200 {
		t.Errorf("not well without a database: %v %v", r, err)
	}
}

// The command line and MCP can send everything too.
func TestACompleteRequestThroughTheOtherDoors(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, _ := start(t)
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	t.Setenv("NABU_WORKSPACE", "mine")
	folder := t.TempDir()
	deck := `{"id":"talk","title":"Talk","slides":[{"scene":"bed"}]}`
	file := func(name, content string) string {
		path := filepath.Join(folder, name)
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
		return path
	}
	kit, scene, talk := file("kit.json", string(plot("rose"))), file("bed.json", string(bed("rose"))), file("talk.json", deck)
	run := func(args ...string) string {
		var out, errs bytes.Buffer
		if code := cli.Run(t.Context(), "test", args, strings.NewReader(""), &out, &errs); code != 0 {
			t.Errorf("%v: %d %s %s", args, code, &out, &errs)
		}
		return out.String()
	}
	run("check", "-style", "clean,garden", "-kit", kit, "-use", scene, talk)
	if out := run("style", "-kit", kit, "clean,garden"); !strings.Contains(out, "rose") {
		t.Error(out)
	}
	run("make", "-style", "clean,garden", "-kit", kit, "-of", "talk", "-o", filepath.Join(folder, "out"), "slides", talk, scene)
	if _, err := os.Stat(filepath.Join(folder, "out", "talk.html")); err != nil {
		t.Error(err)
	}
	run("project", "-style", "clean", "here")
	all := &api.Client{Base: h.URL, Token: token}
	if w, err := all.Workspaces(t.Context()); err != nil || len(w) != 1 || w[0].ID != "mine" {
		t.Errorf("the command line has a workspace: %+v %v", w, err)
	}

	transport := &mcp.StreamableClientTransport{Endpoint: h.URL + "/mcp", HTTPClient: &http.Client{Transport: withToken{}}, DisableStandaloneSSE: true}
	s, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil).Connect(t.Context(), transport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	for name, args := range map[string]map[string]any{
		"check":          {"style": "clean,garden", "scene": json.RawMessage(deck), "kits": []any{plot("rose")}, "uses": []any{bed("rose")}},
		"describe_style": {"style": "clean,garden", "kits": []any{plot("rose")}},
		"export":         {"style": "clean,garden", "kind": "material", "contents": []any{json.RawMessage(deck), bed("rose")}, "kits": []any{plot("rose")}},
	} {
		if a, err := s.CallTool(t.Context(), &mcp.CallToolParams{Name: name, Arguments: args}); err != nil || a.IsError {
			t.Errorf("%s: %+v %v", name, a, err)
		}
	}
}

func second[T any](_ T, err error) error { return err }

// A background of a kit is offered, accepted and drawn, and has its colour in both the picture and what a page gets.
func TestABackgroundOfAKit(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	kit, err := nabu.Files.ReadFile("packs/clean/examples/kit.json")
	if err != nil {
		t.Fatal(err)
	}
	with := func(background string) api.Which {
		return api.Which{Style: "clean,pond", Kits: []json.RawMessage{kit}, Scene: json.RawMessage(strings.Replace(string(bed("fish")), `"nodes"`, `"background":"`+background+`","nodes"`, 1))}
	}
	about, err := c.Describe(ctx, api.StyleRequest{Style: "clean,pond", Lang: "es", Kits: []json.RawMessage{kit}})
	if err != nil || !strings.Contains(string(about), `"background":"ripples","use":"Agua tranquila`) {
		t.Errorf("it is not offered: %s %v", about, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: with("ripples")}); err != nil || !a.OK {
		t.Errorf("%+v %v", a, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: with("nothing")}); err != nil || a.OK {
		t.Errorf("one that doesn't exist: %+v %v", a, err)
	}
	size := map[string]int{}
	for _, background := range []string{"plain", "ripples"} {
		p, err := c.Render(ctx, api.RenderRequest{Which: with(background), Format: "svg", Theme: "light", Scale: 1})
		if err != nil {
			t.Fatal(err)
		}
		size[background] = strings.Count(string(p.Data), "<path") + strings.Count(string(p.Data), "<rect")
	}
	if size["ripples"] != size["plain"]+3 { // a tint and two waves
		t.Errorf("the background is not in the picture: %v", size)
	}
	if _, err := c.SaveKit(ctx, "pond", api.SaveRequest{Content: kit}); err != nil {
		t.Fatal(err)
	}
	if p, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Scene: kit}, Format: "png", Theme: "dark", Scale: 1}); err != nil || len(p.Data) == 0 {
		t.Errorf("the sheet of the kit: %v", err)
	}
}

// A figure says itself, so its board needs no alt text and no places, and the pieces it is made of are nowhere in the answers.
func TestAFigureSaysItself(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	board := func(taken string) api.Which {
		return api.Which{Style: "clean", Scene: json.RawMessage(`{"nabu":1,"id":"part","items":[{"id":"f","kind":"figure","figure":"fraction","with":{"parts":8,"taken":` + taken + `}}],"steps":[{"name":"One"}]}`)}
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: board("3")}); err != nil || !a.OK {
		t.Fatalf("a fraction: %+v %v", a, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: board("9")}); err != nil || a.OK || !strings.Contains(a.Problems[0].Message, "9 of 8 parts") {
		t.Errorf("too many: %+v %v", a, err)
	}
	const said = "A bar. Equal parts: 8. Coloured: 3."
	o, err := c.Render(ctx, api.RenderRequest{Which: board("3"), Format: "outline", Theme: "light", Scale: 1})
	if err != nil || !strings.Contains(string(o.Outline), `"alt":"`+said+`"`) || !strings.Contains(string(o.Outline), "f ("+said+")") || strings.Contains(string(o.Outline), "part8") {
		t.Errorf("outline: %s %v", o.Outline, err)
	}
	if p, err := c.Render(ctx, api.RenderRequest{Which: board("3"), Format: "png", Theme: "light", Scale: 1}); err != nil || len(p.Data) == 0 || p.Alt != said {
		t.Errorf("picture: %q %v", p.Alt, err)
	}
}
