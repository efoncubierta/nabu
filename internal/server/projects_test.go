package server

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
)

func code(err error) string {
	var known *api.Error
	if errors.As(err, &known) {
		return known.Code
	}
	return ""
}

// What an agent does with a project, from the first save to the files, and what must not happen on the way.
// finished exports from the project of the test, and waits for it.
func finished(t *testing.T, c *api.Client, q api.ExportRequest) api.Export {
	t.Helper()
	e, err := c.StartExport(t.Context(), "little", q)
	for err == nil && (e.Status == "waiting" || e.Status == "working") {
		time.Sleep(50 * time.Millisecond)
		e, err = c.Export(t.Context(), e.ID)
	}
	if err != nil || e.Status != "done" {
		t.Fatalf("%+v %v %v", e, e.Error, err)
	}
	return e
}

func TestAProject(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, c := start(t)
	ctx, id := t.Context(), "water/the-water-cycle"
	if _, err := c.PutProject(ctx, "little", api.ProjectRequest{Style: "nope"}); code(err) != "no-such-style" {
		t.Errorf("a project with no such style: %v", err)
	}
	if _, err := c.PutProject(ctx, "little", api.ProjectRequest{Style: "sketchbook", Title: "Little"}); err != nil {
		t.Fatal(err)
	}
	a, err := c.Save(ctx, "little", id, api.SaveRequest{Content: example(t, "scene")})
	if err != nil || !a.OK || a.Revision != 1 {
		t.Fatalf("%+v %v", a, err)
	}

	// Nobody can overwrite what they have not seen, or save what can't be drawn.
	if _, err := c.Save(ctx, "little", id, api.SaveRequest{Content: example(t, "scene")}); code(err) != "conflict" {
		t.Errorf("saved over it without a base: %v", err)
	}
	alt := func(s string) json.RawMessage {
		return json.RawMessage(`[{"op":"replace","path":"/alt","value":"` + s + `"}]`)
	}
	if a, err = c.Save(ctx, "little", id, api.SaveRequest{Patch: alt("second"), Base: 1}); err != nil || a.Revision != 2 {
		t.Fatalf("%+v %v", a, err)
	}
	if _, err := c.Save(ctx, "little", id, api.SaveRequest{Patch: alt("lost"), Base: 1}); code(err) != "conflict" {
		t.Errorf("an old patch was saved: %v", err)
	}
	if _, err := c.Save(ctx, "little", id, api.SaveRequest{Patch: json.RawMessage(`[{"op":"replace","path":"/nodes/0/kind","value":"son"}]`), Base: 2}); code(err) != "cannot-draw" {
		t.Errorf("saved what can't be drawn: %v", err)
	}
	if d, err := c.Document(ctx, "little", id, 1); err != nil || strings.Contains(string(d.Content), "second") {
		t.Errorf("the first version changed: %v", err)
	}

	deck := json.RawMessage(`{"id":"talk","title":"Talk","slides":[{"scene":"` + id + `","notes":"a secret"},{"layout":"close","title":"The end"}]}`)
	if a, err := c.Save(ctx, "little", "talk", api.SaveRequest{Content: deck}); err != nil || !a.OK {
		t.Fatalf("%+v %v", a, err)
	}
	if o, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Project: "little", Document: "talk"}, Format: "outline", Theme: "light", Scale: 1}); err != nil || !strings.Contains(string(o.Outline), "The end") {
		t.Errorf("%s %v", o.Outline, err)
	}
	if err := c.Remove(ctx, "little", id, 2); code(err) != "in-use" {
		t.Errorf("removed a scene that a deck shows: %v", err)
	}

	// Parts without a place get one, and it is kept. A deck that a scene breaks is named.
	loose := json.RawMessage(`{"id":"rain","alt":"It rains on a tree.","nodes":[{"id":"cloud","kind":"rain"},{"id":"tree","kind":"tree"}],"edges":[{"from":"cloud","to":"tree","kind":"falls"}],"steps":[{"say":["It rains."]}]}`)
	if a, err := c.Save(ctx, "little", "rain", api.SaveRequest{Content: loose}); err != nil || !a.OK || !slices.Equal(a.Placed, []string{"cloud", "tree"}) {
		t.Fatalf("%+v %v", a, err)
	}
	if d, err := c.Document(ctx, "little", "rain", 0); err != nil || !strings.Contains(string(d.Content), `"at":[`) {
		t.Errorf("the places were not kept: %s %v", d.Content, err)
	}
	if a, err := c.Save(ctx, "little", "wet", api.SaveRequest{Content: json.RawMessage(`{"id":"wet","title":"Wet","slides":[{"scene":"rain","notes":["one"]}]}`)}); err != nil || !a.OK {
		t.Fatalf("%+v %v", a, err)
	}
	if a, err := c.Save(ctx, "little", "rain", api.SaveRequest{Patch: json.RawMessage(`[{"op":"add","path":"/steps/-","value":{"say":["Still."]}}]`), Base: 1}); err != nil || len(a.Breaks) != 1 || a.Breaks[0].ID != "wet" {
		t.Errorf("nobody said the deck needs a change: %+v %v", a, err)
	}
	if err := c.Remove(ctx, "little", "wet", 1); err != nil {
		t.Error(err)
	}

	e := finished(t, c, api.ExportRequest{Kind: "material", Theme: "light", FPS: 30, Size: 1080})
	for _, f := range []string{"index.html", "material.json", "player.js", "style/style.js", "style/fonts/fonts.css", "scenes/" + id + ".json", "pictures/" + id + ".dark.png"} {
		if !slices.ContainsFunc(e.Files, func(x api.File) bool { return x.Path == f && x.Size > 0 }) {
			t.Errorf("the material has no %s", f)
		}
	}
	for _, f := range e.Files {
		b, err := c.File(ctx, e.ID, f.Path)
		if err != nil || int64(len(b)) != f.Size {
			t.Errorf("%s: %v", f.Path, err)
		}
		if strings.Contains(string(b), "a secret") {
			t.Errorf("%s has the speaker's notes", f.Path)
		}
		// So that a page without boards needn't load what draws them.
		if f.Path == "material.json" && !strings.Contains(string(b), `"kind": "scene"`) && !strings.Contains(string(b), `"kind":"scene"`) {
			t.Errorf("the material doesn't say which are scenes and which are boards: %s", b)
		}
	}
	// A path can't leave the export.
	r, _ := http.NewRequest("GET", h.URL+"/v1/exports/"+e.ID+"/files/..%2Fexport.json", nil)
	r.Header.Set("Authorization", "Bearer "+token)
	if res, err := http.DefaultClient.Do(r); err != nil || res.StatusCode != 404 {
		b, _ := io.ReadAll(res.Body)
		t.Errorf("%d %s %v", res.StatusCode, b, err)
	}
}
