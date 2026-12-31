package server

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
)

func part(taken string) json.RawMessage {
	return json.RawMessage(`{"nabu":1,"id":"part","items":[{"id":"f","kind":"figure","figure":"fraction","with":{"parts":8,"taken":` + taken + `}}],"steps":[{"name":"One"}]}`)
}

const said = "A bar. Equal parts: 8. Coloured: 3."

// A figure says itself, so its board needs no alt text and no places, and the pieces it is made of are nowhere in the answers.
func TestAFigureSaysItself(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	board := func(taken string) api.Which { return api.Which{Style: "clean,maths", Scene: part(taken)} }
	if a, err := c.Check(ctx, api.CheckRequest{Which: board("3")}); err != nil || !a.OK {
		t.Fatalf("a fraction: %+v %v", a, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: board("9")}); err != nil || a.OK || !strings.Contains(a.Problems[0].Message, "9 of 8 parts") {
		t.Errorf("too many: %+v %v", a, err)
	}
	o, err := c.Render(ctx, api.RenderRequest{Which: board("3"), Format: "outline", Theme: "light", Scale: 1})
	if err != nil || !strings.Contains(string(o.Outline), `"alt":"`+said+`"`) || !strings.Contains(string(o.Outline), "f ("+said+")") || strings.Contains(string(o.Outline), "part8") {
		t.Errorf("outline: %s %v", o.Outline, err)
	}
	if p, err := c.Render(ctx, api.RenderRequest{Which: board("3"), Format: "png", Theme: "light", Scale: 1}); err != nil || len(p.Data) == 0 || p.Alt != said {
		t.Errorf("picture: %q %v", p.Alt, err)
	}
}

// A project asks for a set after its style, as for a kit. Without it, a board is refused in words that say which set to ask for.
func TestAProjectAsksForASet(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	all, err := c.Figures(ctx)
	if err != nil || len(all) == 0 || !all[0].BuiltIn || all[0].Figures["fraction"] == "" {
		t.Fatalf("the sets: %+v %v", all, err)
	}
	a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: part("3")}})
	if err != nil || a.OK || len(a.Problems) != 1 || a.Problems[0].Path != "/items/0/figure" || !strings.Contains(a.Problems[0].Message, "<style>,maths") {
		t.Errorf("without its set: %+v %v", a, err)
	}
	if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"}); err != nil {
		t.Fatal(err)
	}
	var known *api.Error
	if _, err := c.Save(ctx, "p", "part", api.SaveRequest{Content: part("3")}); !errors.As(err, &known) || len(known.Problems) != 1 || !strings.Contains(known.Problems[0].Message, "<style>,maths") {
		t.Errorf("saved without its set: %+v", err)
	}
	if p, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean,software,maths"}); err != nil || p.Style != "clean,software@1,maths" {
		t.Fatalf("a kit and a set: %+v %v", p, err)
	}
	if s, err := c.Save(ctx, "p", "part", api.SaveRequest{Content: part("3")}); err != nil || !s.OK {
		t.Errorf("saved with its set: %+v %v", s, err)
	}
	if p, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"}); err != nil || len(p.Breaks) != 1 {
		t.Errorf("whoever takes the set away hears what breaks: %+v %v", p, err)
	}
	for look, want := range map[string]string{"maths": "a style comes first", "clean,maths,maths": "twice", "clean,math": "Sets of figures: maths"} {
		if _, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: look, Scene: part("3")}}); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%s: wanted %q, got %v", look, want, err)
		}
	}
	kit := json.RawMessage(strings.Replace(string(plot("rose")), `"id":"garden"`, `"id":"maths"`, 1))
	if _, err := c.SaveKit(ctx, "maths", api.SaveRequest{Content: kit}); err == nil || !strings.Contains(err.Error(), "a set of figures called maths") {
		t.Errorf("a kit with the name of a set: %v", err)
	}
	for look, wants := range map[string][2]bool{"clean": {false, true}, "clean,maths": {true, false}} { // what it has, and what it could have
		b, err := c.Describe(ctx, api.StyleRequest{Style: look, For: "board"})
		var s struct {
			How     string
			Figures []any
			Sets    []struct{ Set string }
		}
		json.Unmarshal(b, &s)
		offers := slices.ContainsFunc(s.Sets, func(o struct{ Set string }) bool { return o.Set == "maths" }) // never one that is there already
		if err != nil || len(s.Figures) > 0 != wants[0] || strings.Contains(s.How, "f.row2") != wants[0] || offers != wants[1] {
			t.Errorf("%s: %+v %v", look, s, err)
		}
		if f, err := c.Schema(ctx, look, "board"); err != nil || strings.Contains(string(f), `"const":"fraction"`) != wants[0] {
			t.Errorf("the format of %s: %v", look, err)
		}
	}
}

// Figures of two sets share a page, and one value moves both of them. What is missing is asked for by its name.
func TestFiguresOfTwoSetsOnOnePage(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	ctx := t.Context()
	board := json.RawMessage(`{"nabu":1,"id":"noon","values":{"h":12},"dials":{"h":{"name":"Hour","with":"d","grab":"d","from":0,"to":24,"step":0.5,"digits":1,"drag":"round","say":["Turn the Earth."]}},"items":[{"id":"c","kind":"figure","figure":"clock","with":{"time":"h * 60"}},{"id":"d","kind":"figure","figure":"day","with":{"latitude":40,"month":6,"hour":"h"}}],"steps":[{"name":"Noon","show":["c","d"]}]}`)
	look := api.Which{Style: "clean,maths,science", Scene: board}
	if a, err := c.Check(ctx, api.CheckRequest{Which: look}); err != nil || !a.OK {
		t.Fatalf("both sets: %+v %v", a, err)
	}
	p, err := c.Render(ctx, api.RenderRequest{Which: look, Format: "png", Theme: "light", Scale: 1})
	if err != nil || len(p.Data) == 0 || !strings.HasPrefix(p.Alt, "A clock.") || !strings.Contains(p.Alt, "Earth") {
		t.Errorf("the picture says both: %q %v", p.Alt, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean,maths", Scene: board}}); err != nil || a.OK || len(a.Problems) != 1 || a.Problems[0].Path != "/items/1/figure" || !strings.Contains(a.Problems[0].Message, "science") {
		t.Errorf("without one of them: %+v %v", a, err)
	}
	f, err := c.Schema(ctx, "clean,maths,science", "board")
	if err != nil || !strings.Contains(string(f), `"const":"clock"`) || !strings.Contains(string(f), `"const":"day"`) {
		t.Errorf("the format has both: %v", err)
	}
	if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean,maths,science"}); err != nil {
		t.Fatal(err)
	}
	if s, err := c.Save(ctx, "p", "noon", api.SaveRequest{Content: board}); err != nil || !s.OK {
		t.Errorf("saved with both: %+v %v", s, err)
	}
}

// Slides in one file have the figures inside, in the language of the talk.
func TestSlidesWithAFigure(t *testing.T) {
	run := talkingIn(t, "clean,maths", `{"id":"talk","title":"Talk","slides":[{"scene":"part"}]}`, string(part("3")))
	var there bool
	if run(`return seen().includes('aria-label="`+said+`"')`, &there); !there {
		t.Error("the figure is not in the slides")
	}
}

// An extension can bring a set, whose code imports the engine by the same names as a style.
func TestASetFromAnExtension(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	// The fraction of maths under another name, with the files that it needs.
	files := map[string]string{
		"figures/ours/set.json":     `{"title":"Ours","about":"One figure.","figures":{"share":"Equal parts."}}`,
		"figures/ours/src/index.ts": "import type { FigureSet } from 'nabu/engine/figures/figure.ts';\nimport { fraction } from './fraction.ts';\nexport const set: FigureSet = { id: 'ours', figures: { share: fraction } };\n",
	}
	for _, f := range []string{"schema.json", "guide.md", "src/fraction.ts", "src/layout.ts", "src/numbers.ts"} {
		b, err := nabu.Files.ReadFile("figures/maths/" + f)
		if err != nil {
			t.Fatal(err)
		}
		files["figures/ours/"+f] = strings.ReplaceAll(string(b), `"const": "fraction"`, `"const": "share"`)
	}
	c, ctx := extended(t, map[string]any{"extensions": []any{map[string]string{"from": folder(t, map[string]any{"nabu": 4, "id": "ours", "title": "Ours", "version": "1"}, files)}}}), t.Context()
	if x, err := c.Extensions(ctx); err != nil || len(x) != 1 || len(x[0].Figures) != 1 {
		t.Errorf("what it brings: %+v %v", x, err)
	}
	board := json.RawMessage(strings.Replace(string(part("3")), `"fraction"`, `"share"`, 1))
	if a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean,maths,ours", Scene: board}}); err != nil || !a.OK {
		t.Errorf("a figure of its set: %+v %v", a, err)
	}
	if a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: board}}); err != nil || a.OK || !strings.Contains(a.Problems[0].Message, "<style>,ours") {
		t.Errorf("without it: %+v %v", a, err)
	}
}

// A value that goes on by itself is checked all the way round, and what is wrong with it is said at its place in the file.
func TestAValueThatGoesOn(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	check := func(run string) api.CheckResponse {
		scene := `{"nabu":1,"id":"day","values":{"h":9},"runs":{"h":` + run + `},"items":[{"id":"d","kind":"figure","figure":"day","with":{"latitude":40,"month":6,"hour":"h","write":true}}],"steps":[{"name":"One"}]}`
		a, err := c.Check(t.Context(), api.CheckRequest{Which: api.Which{Style: "clean,science", Scene: json.RawMessage(scene)}})
		if err != nil {
			t.Fatal(err)
		}
		return a
	}
	if a := check(`{"from":0,"to":24,"seconds":16,"jump":true}`); !a.OK {
		t.Errorf("a day: %+v", a)
	}
	if a := check(`{"from":0,"to":24,"seconds":16}`); a.OK || a.Problems[0].Code != "movement" || a.Problems[0].Path != "/runs/h" {
		t.Errorf("a jump: %+v", a)
	}
	if a := check(`{"from":0,"to":24,"seconds":16,"faster":true}`); a.OK || a.Problems[0].Code != "shape" {
		t.Errorf("a word that isn't there: %+v", a)
	}
}
