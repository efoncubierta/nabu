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
