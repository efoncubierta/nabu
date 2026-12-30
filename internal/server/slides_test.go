package server

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
)

// talking makes the slides of a deck, opens them as somebody would who got the file, and gives what runs a script there. The script has press, for a key, wait, until and seen, which is what the slide shows.
func talking(t *testing.T, deck string, uses ...string) func(js string, out any) {
	t.Helper()
	return talkingIn(t, "clean", deck, uses...)
}

func talkingIn(t *testing.T, style, deck string, uses ...string) func(js string, out any) {
	t.Helper()
	b, err := chrome.Start("")
	if err != nil {
		t.Skip(err)
	}
	t.Cleanup(b.Close)
	h, _ := start(t)
	c := &api.Client{Base: h.URL, Token: token}
	contents := []json.RawMessage{json.RawMessage(deck)}
	for _, u := range uses {
		contents = append(contents, json.RawMessage(u))
	}
	e, err := c.Make(t.Context(), api.FilesRequest{ExportRequest: api.ExportRequest{Kind: "slides", Documents: []string{"talk"}}, Style: style, Contents: contents})
	e = waited(t, c, e, err)
	page, err := c.File(t.Context(), e.ID, "talk.html")
	if err != nil {
		t.Fatal(err)
	}
	at := filepath.Join(t.TempDir(), "talk.html")
	if err := os.WriteFile(at, page, 0o600); err != nil {
		t.Fatal(err)
	}
	tab, err := b.Blank(t.Context(), "file://"+at, chrome.Size{Width: 1280, Height: 800, Scale: 1})
	if err != nil {
		t.Fatal(err)
	}
	if err := tab.Until(t.Context(), `document.readyState === 'complete' && !!document.querySelector('.screen svg')`); err != nil {
		t.Fatal(err)
	}
	// Nobody looks at this window, so Chrome would never paint it, nor say when.
	if err := tab.Eval(t.Context(), `window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 16); true`, nil); err != nil {
		t.Fatal(err)
	}
	return func(js string, out any) {
		t.Helper()
		ctx, cancel := context.WithTimeout(t.Context(), 20*time.Second)
		defer cancel()
		if err := tab.Eval(ctx, `(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),seen=()=>document.querySelector('.screen').innerHTML,press=k=>document.querySelector('main').dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true})),until=async f=>{for(let n=0;n<400;n++){if(f())return true;await wait(10)}throw new Error('never '+f)};`+js+`})()`, out); err != nil {
			t.Fatal(err)
		}
	}
}

const sayings = `{"layout":"title","title":"One"},{"layout":"points","title":"Two","points":["First","Second"]},{"layout":"close","title":"Three"}`

// A change plays on the way on. A key meanwhile finishes it, and does nothing else. Going back only pushes.
func TestSlidesTakeEachOthersPlace(t *testing.T) {
	run := talking(t, `{"id":"talk","title":"Talk","change":"push","slides":[`+sayings+`]}`)
	var a []bool
	run(`const both=()=>/>One</.test(seen())&&/>Two</.test(seen()),moves=()=>/translate\(/.test(seen()),out=[];
		press('ArrowRight');await until(both);out.push(moves(),location.hash==='#2');press('ArrowRight');await wait(30);out.push(!both(),location.hash==='#2',/>First</.test(seen())&&!/>Second</.test(seen()));
		press('ArrowRight');await wait(30);out.push(location.hash==='#2.2',!/>One</.test(seen()));press('Home');out.push(location.hash==='#1',!both());
		press('ArrowRight');await until(both);await until(()=>!both());out.push(/>Two</.test(seen()));press('ArrowLeft');await until(both);out.push(moves());await until(()=>!both());out.push(/>One</.test(seen()));press('ArrowLeft');out.push(location.hash==='#1');return out`, &a)
	for i, ok := range a {
		if !ok {
			t.Errorf("what is looked at %d: %v", i+1, a)
		}
	}
}

// A deck that says nothing goes on as it did.
func TestSlidesWithoutAChange(t *testing.T) {
	run := talking(t, `{"id":"talk","title":"Talk","slides":[`+sayings+`]}`)
	var ok bool
	if run(`press('ArrowRight');for(let n=0;n<20;n++){if(/>One</.test(seen()))return false;await wait(10)}return true`, &ok); !ok {
		t.Error("the slide before is still there")
	}
}

// A deck names files beside it, and what comes out of the command is one page with them in it.
func TestSlidesWithPicturesFromFiles(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, _ := start(t)
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	t.Setenv("NABU_WORKSPACE", "mine")
	folder := t.TempDir()
	m := image.NewGray(image.Rect(0, 0, 80, 60))
	var b bytes.Buffer
	if err := png.Encode(&b, m); err != nil {
		t.Fatal(err)
	}
	talk := filepath.Join(folder, "talk.json")
	write := func(file string) {
		deck := `{"id":"talk","title":"Talk","pictures":{"it":{"file":"` + file + `","alt":"Black","own":true}},"slides":[{"layout":"picture","picture":"it"}]}`
		if os.WriteFile(filepath.Join(folder, "it.png"), b.Bytes(), 0o600) != nil || os.WriteFile(talk, []byte(deck), 0o600) != nil {
			t.Fatal("no files")
		}
	}
	run := func(args ...string) (int, string) {
		var out, errs bytes.Buffer
		code := cli.Run(t.Context(), "test", args, strings.NewReader(""), &out, &errs)
		return code, out.String() + errs.String()
	}
	write("it.png")
	if code, said := run("check", "-style", "clean", talk); code != 0 {
		t.Errorf("check: %d %s", code, said)
	}
	if code, said := run("make", "-style", "clean", "-o", folder, "slides", talk); code != 0 {
		t.Errorf("make: %d %s", code, said)
	}
	page, err := os.ReadFile(filepath.Join(folder, "talk.html"))
	if err != nil || !bytes.Contains(page, []byte("data:image/png;base64,")) || bytes.Contains(page, []byte("it.png")) {
		t.Errorf("the page has no picture in it: %v", err)
	}
	write("../it.png")
	if code, said := run("check", "-style", "clean", talk); code == 0 || !strings.Contains(said, "not in the folder of the deck") {
		t.Errorf("a file of another folder: %d %s", code, said)
	}
}
