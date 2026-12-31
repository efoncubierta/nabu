package server

import (
	"bytes"
	"fmt"
	"image/png"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
)

const row = `{"nabu": 1, "id": "row", "alt": "A dot that moves", "items": [{"id": "page", "kind": "axes", "name": "A line", "about": "It counts.", "at": [80, 160], "size": [1100, 400], "x": [0, 10], "y": [0, 10]}, {"id": "it", "kind": "dot", "on": "page", "role": "main", "name": "The dot", "about": "It is at n.", "at": ["n", 5]}], "values": {"n": 2}, "dials": {"n": {"name": "Where", "with": "it", "from": 0, "to": 10, "step": 1, "digits": 0, "grab": "it", "say": ["Here?"]}}, "steps": [{"name": "Yours", "say": ["Put it."]}, {"name": "Ours", "say": ["It is here."], "set": {"n": 7}}], "tall": {"page": {"at": [80, 200], "size": [560, 600]}}}`

func TestOneIdeaTakenAllTheWay(t *testing.T) {
	b, err := chrome.Start("")
	if err != nil {
		t.Skip(err)
	}
	t.Cleanup(b.Close)
	if _, err := exec.LookPath("ffprobe"); err != nil {
		t.Skip("needs ffmpeg")
	}
	h, _ := start(t)
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	dir, out := t.TempDir(), t.TempDir()
	for name, text := range map[string]string{
		"project.json": `{"title": "T", "pack": "clean", "lang": "en"}`, "scenes/row.json": row,
		"decks/told.json": `{"nabu": 1, "id": "told", "title": "Told", "slides": [{"layout": "title", "title": "Where is it?", "part": "result", "fill": true, "notes": "A SECRET of three seconds or so, to be said aloud."}, {"scene": "row", "fill": true}]}`,
		"idea.md":         "---\ntitle: Where is it?\nsummary: Nobody knows.\nlang: es\ntalk: decks/told.json\naddress: https://example.org/where\n---\n\nTry[^a].\n\n![Move it.](scenes/row.json#2)\n\n[^a]: Us.\n",
	} {
		at := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(at), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(at, []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	run := func(args ...string) (string, int) {
		var said, errs bytes.Buffer
		code := cli.Run(t.Context(), "test", append([]string{"make"}, args...), strings.NewReader(""), &said, &errs)
		return said.String() + errs.String(), code
	}
	idea := filepath.Join(dir, "idea.md")
	if said, code := run("all", idea, "-size", "360", "-fps", "4", "-o", out); code != 0 {
		t.Fatal(said)
	}
	read := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile(filepath.Join(out, name))
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	size := func(name string) (v struct {
		w, h int
		sec  float64
	}) {
		t.Helper()
		b, err := exec.Command("ffprobe", "-loglevel", "error", "-select_streams", "v", "-show_entries", "stream=width,height,duration", "-of", "csv=p=0", filepath.Join(out, name)).Output()
		if err != nil {
			t.Fatal(err)
		}
		if _, err := fmt.Sscanf(string(b), "%d,%d,%f", &v.w, &v.h, &v.sec); err != nil {
			t.Fatal(err, string(b))
		}
		return v
	}
	if wide, tall := size("told.mp4"), size("told-tall.mp4"); wide.w != 640 || wide.h != 360 || tall.w != 360 || tall.h != 640 || math.Abs(wide.sec-tall.sec) > .3 || wide.sec < 5 {
		t.Errorf("the videos: %+v and %+v", wide, tall)
	}
	if card, err := png.DecodeConfig(bytes.NewReader(read("told-card.png"))); err != nil || card.Width != 1200 || card.Height != 630 {
		t.Errorf("the card: %+v %v", card, err)
	}
	page := string(read("index.html"))
	for _, want := range []string{`<html lang="es">`, `<h1>Where is it?</h1>`, `content="https://example.org/where/told-card.png"`, `<meta name="description" content="Nobody knows.">`, `<figcaption>Move it.</figcaption>`, `<li id="note-a">Us.`} {
		if !strings.Contains(page, want) {
			t.Errorf("the page has no %s", want)
		}
	}
	filepath.WalkDir(out, func(p string, d os.DirEntry, _ error) error {
		if b, _ := os.ReadFile(p); bytes.Contains(b, []byte("SECRET")) {
			t.Errorf("the notes are in %s, and nobody asked for them", p)
		}
		return nil
	})
	site := httptest.NewServer(http.FileServer(http.Dir(out)))
	t.Cleanup(site.Close)
	for _, at := range []string{site.URL, "file://" + filepath.Join(out, "index.html")} { // on a web server, and with a double click
		tab, err := b.Blank(t.Context(), at, chrome.Size{Width: 390, Height: 800, Scale: 1})
		if err != nil {
			t.Fatal(err)
		}
		if err := tab.Until(t.Context(), `document.querySelector('nabu-scene')?.step > 0`); err != nil {
			t.Fatal(at, err)
		}
		var got struct {
			Step, Wide, Buttons, N int
			Cover, Play, Letters   bool
		}
		if err := tab.Eval(t.Context(), `(async () => { const s = document.querySelector('nabu-scene'), r = s.shadowRoot, seen = e => !!e && e.getClientRects().length > 0, step = s.step; s.turn('n', 4); const letters = (await document.fonts.load('600 20px Inter')).length > 0; return { step, letters, wide: document.documentElement.scrollWidth, n: s.values.n, buttons: [...r.querySelectorAll('button')].filter(seen).length, play: seen(r.querySelector('.play')), cover: seen(document.querySelector('.cover .tall svg')) } })()`, &got); err != nil {
			t.Fatal(at, err)
		}
		if got.Step != 2 || got.Wide != 390 || got.Buttons != 2 || got.N != 4 || got.Play || !got.Cover || !got.Letters {
			t.Errorf("%s on a phone: %+v", at, got)
		}
	}

	// What is wrong is told before anything is made.
	for says, text := range map[string]string{
		"no such file beside it": "# T\n\n![x](scenes/none.json)\n",
		"has no title":           "Only words.",
		"say which one":          "# T\n\n![x](scenes/row.json)\n",
		"no such step":           "---\ntitle: T\ntalk: decks/told.json\n---\n![x](scenes/row.json#9)\n",
	} {
		if err := os.WriteFile(idea, []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
		if said, code := run("all", idea, "-o", out); code == 0 || !strings.Contains(said, says) {
			t.Errorf("wanted %q, got %s", says, said)
		}
	}
}
