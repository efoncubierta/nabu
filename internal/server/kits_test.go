package server

import (
	"bytes"
	"encoding/json"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
)

// A kit changes, and what was made with it does not, until somebody asks.
func TestAKitAndItsProjects(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	look := func() string {
		a, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Project: "walk", Document: "eat"}, Format: "svg", Theme: "light", Scale: 1})
		if err != nil {
			t.Fatal(err)
		}
		return string(a.Data)
	}

	// Taking a starter makes it the user's own.
	if p, err := c.PutProject(ctx, "walk", api.ProjectRequest{Style: "everyday", Lang: "es"}); err != nil || p.Style != "everyday@1" {
		t.Fatalf("%+v %v", p, err)
	}
	eat := json.RawMessage(`{"id":"eat","alt":"El perro come.","nodes":[{"id":"a","kind":"apple"},{"id":"d","kind":"dog"}],"edges":[{"from":"a","to":"d","kind":"flows"}],"steps":[{"say":["El perro come."]}]}`)
	if a, err := c.Save(ctx, "walk", "eat", api.SaveRequest{Content: eat}); err != nil || !a.OK {
		t.Fatalf("%+v %v", a, err)
	}
	before := look()
	if !strings.Contains(before, "Perro") {
		t.Error("the names are not in the language of the project")
	}

	// A new revision without the dog.
	k, err := c.Kit(ctx, "everyday", 0)
	if err != nil {
		t.Fatal(err)
	}
	var content map[string]any
	if err := json.Unmarshal(k.Content, &content); err != nil {
		t.Fatal(err)
	}
	delete(content["parts"].(map[string]any), "dog")
	for _, w := range content["words"].(map[string]any) {
		delete(w.(map[string]any)["parts"].(map[string]any), "dog")
	}
	less, _ := json.Marshal(content)
	if _, err := c.SaveKit(ctx, "everyday", api.SaveRequest{Content: less}); code(err) != "conflict" {
		t.Errorf("saved over a kit without a base: %v", err)
	}
	a, err := c.SaveKit(ctx, "everyday", api.SaveRequest{Content: less, Base: 1})
	if err != nil || a.Revision != 2 || !slices.Equal(a.Behind, []string{"walk"}) {
		t.Fatalf("%+v %v", a, err)
	}
	if look() != before {
		t.Error("a new revision of the kit changed a project")
	}
	if err := c.RemoveKit(ctx, "everyday", 2); code(err) != "in-use" {
		t.Errorf("removed a kit that a project has: %v", err)
	}

	// Asked for, it comes, and says what it breaks. There is a way back.
	if p, err := c.PutProject(ctx, "walk", api.ProjectRequest{Style: "everyday"}); err != nil || p.Style != "everyday@2" || len(p.Breaks) != 1 || p.Breaks[0].ID != "eat" {
		t.Errorf("%+v %v", p, err)
	}
	if p, err := c.PutProject(ctx, "walk", api.ProjectRequest{Style: "everyday@1"}); err != nil || len(p.Breaks) != 0 || look() != before {
		t.Errorf("%+v %v", p, err)
	}

	// What can't be drawn is refused, and so is anything that is not data of a kit.
	for _, bad := range []string{
		`[{"op":"replace","path":"/parts/bird/role","value":"nope"}]`,
		`[{"op":"add","path":"/parts/bird/shapes/0/fill","value":"red\" onload=\"alert(1)"}]`,
		`[{"op":"add","path":"/parts/bird/draw","value":"<script>alert(1)</script>"}]`,
	} {
		if _, err := c.SaveKit(ctx, "everyday", api.SaveRequest{Patch: json.RawMessage(bad), Base: 2}); code(err) != "cannot-draw" {
			t.Errorf("saved %s: %v", bad, err)
		}
	}
	if _, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Style: "nope", Scene: eat}, Format: "svg", Theme: "light", Scale: 1}); code(err) != "no-such-style" || !strings.Contains(err.Error(), "everyday") {
		t.Errorf("a wrong style doesn't say which kits there are: %v", err)
	}
}

// A project can have several kits, and kits come from anywhere.
func TestInstallingAndCombiningKits(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, c := start(t)
	ctx := t.Context()
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	run := func(args ...string) (int, string) {
		var out, errs bytes.Buffer
		n := cli.Run(ctx, "test", args, strings.NewReader(""), &out, &errs)
		return n, out.String() + errs.String()
	}

	// The names stay, whichever comes first, and each kit keeps its revision.
	p, err := c.PutProject(ctx, "firm", api.ProjectRequest{Style: "sketchbook, software, everyday"})
	if err != nil || p.Style != "sketchbook,software@1,everyday@1" {
		t.Fatalf("%+v %v", p, err)
	}
	scene := json.RawMessage(`{"id":"ask","alt":"Somebody asks a server.","nodes":[{"id":"a","kind":"person"},{"id":"b","kind":"server"}],"edges":[{"from":"a","to":"b","kind":"flows"}],"steps":[{"say":["Somebody asks."]}]}`)
	if a, err := c.Save(ctx, "firm", "ask", api.SaveRequest{Content: scene}); err != nil || !a.OK {
		t.Fatalf("%+v %v", a, err)
	}
	if err := c.RemoveKit(ctx, "everyday", 1); code(err) != "in-use" {
		t.Errorf("removed the second kit of a project: %v", err)
	}
	for _, bad := range []string{"software,sketchbook", "software,software", "sketchbook,nope"} {
		if _, err := c.PutProject(ctx, "bad", api.ProjectRequest{Style: bad}); err == nil {
			t.Errorf("took %s", bad)
		}
	}

	// From a file, then a newer one from an address.
	pond, _ := os.ReadFile("../../packs/sketchbook/examples/kit.json")
	file := filepath.Join(t.TempDir(), "pond.json")
	os.WriteFile(file, pond, 0o600)
	for range 2 { // the second time there is nothing to do
		if n, out := run("install", file); n != 0 || !strings.Contains(out, "pond, revision 1") {
			t.Fatal(n, out)
		}
	}
	web := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Write(bytes.Replace(pond, []byte("Any fish."), []byte("Every fish."), 1))
	}))
	defer web.Close()
	was := http.DefaultTransport
	http.DefaultTransport = web.Client().Transport
	defer func() { http.DefaultTransport = was }()
	if n, out := run("install", web.URL+"/pond.json"); n == 0 || !strings.Contains(out, "-update") {
		t.Error("replaced a kit without being asked:", n, out)
	}
	if n, out := run("install", "-update", web.URL+"/pond.json"); n != 0 || !strings.Contains(out, "pond, revision 2") {
		t.Error(n, out)
	}
	if n, out := run("install", "business"); n != 0 || !strings.Contains(out, "business, revision 1") {
		t.Error(n, out)
	}
	if n, _ := run("install", strings.Replace(web.URL, "https", "http", 1)); n != 2 {
		t.Error("took a kit from an address without https")
	}
}

// Whoever makes a kit looks at the ones there are first, and at their own without colour.
func TestLookingAtAKit(t *testing.T) {
	h, c := start(t)
	ctx := t.Context()
	a, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Kit: "everyday"}})
	if err != nil || a.Alt != "Everyday" {
		t.Fatalf("%q, %v", a.Alt, err)
	}
	if k, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Kit: "everyday", Style: "sketchbook"}}); err != nil || !k.OK {
		t.Errorf("%+v, %v", k, err)
	}
	_, err = c.Render(ctx, api.RenderRequest{Which: api.Which{Kit: "nothing"}})
	refused(t, err, "not-found")
	_, err = c.Render(ctx, api.RenderRequest{Which: api.Which{Kit: "everyday", Scene: json.RawMessage(`{}`)}})
	refused(t, err, "no-scene")

	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	t.Chdir(t.TempDir())
	var out bytes.Buffer
	if code := cli.Run(ctx, "test", []string{"render", "everyday", "-o", "all.png"}, nil, &out, &out); code != 0 {
		t.Errorf("%d: %s", code, &out)
	}
	out.Reset()
	if code := cli.Run(ctx, "test", []string{"render", "everyda.json"}, nil, &out, &out); code != 2 || !strings.Contains(out.String(), "no such file") {
		t.Errorf("%d: %s", code, &out)
	}

	// Without colour, every point is as red as it is green and blue.
	g, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Kit: "everyday"}, Grey: true})
	if err != nil {
		t.Fatal(err)
	}
	coloured := func(b []byte) (n int) {
		p, err := png.Decode(bytes.NewReader(b))
		if err != nil {
			t.Fatal(err)
		}
		for x := 0; x < p.Bounds().Dx(); x += 3 {
			for y := 0; y < p.Bounds().Dy(); y += 3 {
				if r, g, b, _ := p.At(x, y).RGBA(); max(r, g, b)-min(r, g, b) > 0x300 {
					n++
				}
			}
		}
		return n
	}
	if coloured(a.Data) == 0 || coloured(g.Data) != 0 {
		t.Errorf("%d points have a colour, and %d without it", coloured(a.Data), coloured(g.Data))
	}
}

// A sheet that draws a thin part larger than a wide one hides which one is really small in a scene.
func TestASheetHasOneScale(t *testing.T) {
	_, c := start(t)
	kit := json.RawMessage(`{"nabu":1,"id":"two","title":"Two","about":"Two parts.","base":"clean","colours":{"work":{"light":"#79bfe6","use":"Work."}},"parts":{
		"wide":{"name":"Wide","use":"A wide one.","role":"work","shapes":[{"kind":"box","at":[0,0],"size":[148,100],"fill":"work"}]},
		"thin":{"name":"Thin","use":"A thin one.","role":"work","shapes":[{"kind":"box","at":[0,0],"size":[30,100],"fill":"work"}]}}}`)
	a, err := c.Render(t.Context(), api.RenderRequest{Which: api.Which{Scene: kit}, Format: "svg"})
	if err != nil {
		t.Fatal(err)
	}
	all := regexp.MustCompile(`scale\(([\d.]+)\)`).FindAllString(string(a.Data), -1)
	if len(all) < 2 || len(slices.Compact(slices.Clone(all))) != 1 {
		t.Errorf("the parts are drawn at %v", all)
	}
}
