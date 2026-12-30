package engine

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/efoncubierta/nabu"
	nabuapi "github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
)

func ready(t *testing.T, folder string) *Engine {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	e := New(nabu.Files, folder)
	t.Cleanup(e.Close)
	return e
}

// One scene that never ends must not take the server with it.
func TestAStuckPageIsReplaced(t *testing.T) {
	e := ready(t, t.TempDir())
	var out any
	if err := e.Ask(t.Context(), Look{Style: "sketchbook"}, "describe", &out, nil); err != nil {
		t.Fatal(err)
	}
	e.limit = 300 * time.Millisecond
	var known *nabuapi.Error
	if err := e.Ask(t.Context(), Look{Style: "sketchbook"}, "describe && (() => { for (;;); })", &out, nil); !errors.As(err, &known) || known.Code != "too-slow" {
		t.Fatalf("got %v", err)
	}
	e.limit = Limit
	if err := e.Ask(t.Context(), Look{Style: "sketchbook"}, "describe", &out, nil); err != nil {
		t.Fatalf("after a stuck page: %v", err)
	}
}

// A style of the folder it works on is found first, is built with the engine, and can be edited while the server runs.
func TestAStyleOfTheFolder(t *testing.T) {
	folder := t.TempDir()
	mine := filepath.Join(folder, "packs", "mine")
	if err := os.CopyFS(mine, os.DirFS("../../packs/sketchbook")); err != nil {
		t.Fatal(err)
	}
	e := ready(t, folder)
	var out struct{ Title string }
	title := func(name string) {
		b, _ := os.ReadFile("../../packs/sketchbook/pack.json")
		os.WriteFile(filepath.Join(mine, "pack.json"), []byte(string(b[:len("{\n  \"title\": \"")])+name+string(b[len("{\n  \"title\": \"Sketchbook"):])), 0o644)
		if err := e.Ask(t.Context(), Look{Style: "mine"}, "describe", &out, nil); err != nil {
			t.Fatal(err)
		}
		if out.Title != name {
			t.Errorf("the title is %q, not %q", out.Title, name)
		}
	}
	title("First")
	title("Second")
	for _, bad := range []string{"../mine", "nope", ""} {
		if err := e.Ask(t.Context(), Look{Style: bad}, "describe", &out, nil); err == nil {
			t.Errorf("found a style called %q", bad)
		}
	}
}

// Every request can bring a kit of its own, so pages and their kits must not pile up.
func TestPagesDoNotPileUp(t *testing.T) {
	e := ready(t, t.TempDir())
	for i := range most + 4 {
		kit := nabuapi.Kit{ID: "k", Base: "clean", Content: json.RawMessage(fmt.Sprintf(`{"id":"k","title":"K%d","about":"","base":"clean","parts":{}}`, i))}
		var out any
		if err := e.Ask(t.Context(), Look{Style: "clean,k", Kits: []nabuapi.Kit{kit}}, "describe", &out, nil); err != nil {
			t.Fatal(err)
		}
	}
	if len(e.pages) != most {
		t.Errorf("%d pages are open, not %d", len(e.pages), most)
	}
}

// A material can be larger than what Chrome takes in one message, so it goes in pieces. They must not cut a letter in two.
func TestALargeMessageArrivesWhole(t *testing.T) {
	e := ready(t, t.TempDir())
	c := Code{fstest.MapFS{"extension.js": {Data: []byte(`export const check = ({ text }) => [{ code: 'x', path: '', message: text.length + ' ' + /^é+$/.test(text) }];`)}}, []string{"check"}}
	var out []struct{ Message string }
	if err := e.Closed(t.Context(), "", c, 20*time.Second, "check", &out, map[string]string{"text": strings.Repeat("é", 3*piece/2)}); err != nil {
		t.Fatal(err)
	}
	if want := fmt.Sprint(3*piece/2, " true"); out[0].Message != want {
		t.Errorf("got %s, wanted %s", out[0].Message, want)
	}
}

// A tall film is taller than its drawing. What is around it is paper too, in any theme.
func TestATallFilmIsPaperToItsEdges(t *testing.T) {
	e := ready(t, t.TempDir())
	scene, err := nabu.Files.ReadFile("packs/clean/examples/scene.json")
	if err != nil {
		t.Fatal(err)
	}
	tabs, err := e.Tabs(t.Context(), Look{Style: "clean"}, 1)
	if err != nil {
		t.Fatal(err)
	}
	defer tabs[0].Stop()
	js, _ := Call("film", json.RawMessage(scene), "dark")
	size := chrome.Size{Width: 720, Height: 1280, Scale: 1}
	if err := errors.Join(tabs[0].Resize(t.Context(), size), tabs[0].Eval(t.Context(), js, nil)); err != nil {
		t.Fatal(err)
	}
	b, err := tabs[0].Frame(t.Context(), 1)
	if err != nil {
		t.Fatal(err)
	}
	p, err := png.Decode(bytes.NewReader(b))
	if err != nil {
		t.Fatal(err)
	}
	for _, y := range []int{0, 1279} {
		if r, g, b, _ := p.At(2, y).RGBA(); max(r, g, b) > 0x4000 {
			t.Errorf("it is pale at %d: %x %x %x", y, r, g, b)
		}
	}
}

// The limit is for what the code does, and not for a computer that is slow to open its page. Every way of getting stuck still ends.
func TestOpeningAPageIsNotTheFaultOfItsCode(t *testing.T) {
	e := ready(t, t.TempDir())
	code := func(js string) Code {
		return Code{fstest.MapFS{"extension.js": {Data: []byte(js)}}, []string{"check"}}
	}
	slow := func(key string, c Code, limit time.Duration) error {
		var out any
		return e.closed(t.Context(), key, c, limit, func() { time.Sleep(limit + limit/2) }, "check", &out, map[string]string{})
	}
	if err := slow("well", code(`export const check = () => [];`), 4*time.Second); err != nil {
		t.Errorf("a slow computer: %v", err)
	}
	for where, js := range map[string]string{"asked": `export const check = () => { for (;;); };`, "loading": `for (;;); export const check = () => [];`} {
		began := time.Now()
		if err := slow(where, code(js), 4*time.Second); err == nil || !strings.Contains(err.Error(), "took more than 4s") {
			t.Errorf("stuck while %s: %v", where, err)
		}
		if took := time.Since(began); took > opening {
			t.Errorf("stuck while %s: it took %s to say so", where, took)
		}
	}
	if err := slow("asked", code(`export const check = () => [];`), 4*time.Second); err != nil {
		t.Errorf("after one that was stuck: %v", err)
	}
}
