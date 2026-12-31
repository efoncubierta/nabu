package server

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
)

// colourAt is what is in a place of a video at a moment, each from 0 to 1 of its width and its height.
func colourAt(t *testing.T, path string, sec, x, y float64) (r, g, b int) {
	t.Helper()
	out, err := exec.Command("ffmpeg", "-loglevel", "error", "-ss", fmt.Sprint(sec), "-i", path, "-frames:v", "1", "-vf", fmt.Sprintf("crop=8:8:iw*%g:ih*%g,scale=1:1", x, y), "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1").Output()
	if err != nil || len(out) < 3 {
		t.Fatalf("no picture at %g: %v", sec, err)
	}
	return int(out[0]), int(out[1]), int(out[2])
}

var cue = regexp.MustCompile(`(\d\d):(\d\d):(\d\d\.\d{3}) --> (\d\d):(\d\d):(\d\d\.\d{3})\n(.+)`)

type written struct {
	from, to float64
	text     string
}

func cues(b []byte) (out []written) {
	sec := func(h, m, s string) float64 {
		a, _ := strconv.ParseFloat(h, 64)
		b, _ := strconv.ParseFloat(m, 64)
		c, _ := strconv.ParseFloat(s, 64)
		return a*3600 + b*60 + c
	}
	for _, m := range cue.FindAllStringSubmatch(string(b), -1) {
		out = append(out, written{sec(m[1], m[2], m[3]), sec(m[4], m[5], m[6]), m[7]})
	}
	return out
}

// red is a picture that nobody could take for a slide.
func red(t *testing.T) string {
	t.Helper()
	p := image.NewRGBA(image.Rect(0, 0, 800, 960))
	for i := range p.Pix {
		p.Pix[i] = []byte{230, 0, 0, 255}[i%4]
	}
	var b bytes.Buffer
	if err := png.Encode(&b, p); err != nil {
		t.Fatal(err)
	}
	return base64.StdEncoding.EncodeToString(b.Bytes())
}

func TestATalkBecomesAVideoWithOneCommand(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	if _, err := exec.LookPath("ffprobe"); err != nil {
		t.Skip("needs ffmpeg")
	}
	h, _ := start(t)
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	dir := t.TempDir()
	write := func(name string, b []byte) {
		t.Helper()
		if err := os.MkdirAll(filepath.Dir(filepath.Join(dir, name)), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), b, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write("talk.json", []byte(`{"nabu": 1, "id": "talk", "title": "A talk", "change": "push", "pictures": {"red": {"alt": "Red", "own": true, "w": 800, "h": 960, "data": "data:image/png;base64,`+red(t)+`"}},
	 "slides": [{"layout": "title", "title": "Hello", "notes": "Good morning. A & B are here."}, {"scene": "told", "from": 1, "to": 2, "notes": ["The first.", "The second."]}, {"layout": "picture", "picture": "red"}]}`))
	write("scenes/told.json", []byte(spoken))
	write("voice/1.mp3", saying(t, 1, 4, .3).Data)
	write("voice/03-the-second.mp3", saying(t, 3, 6, .3).Data)
	write("voice/notes.txt", []byte("not a sound"))
	make := func(args ...string) (string, string, int) {
		t.Helper()
		var out, errs bytes.Buffer
		code := cli.Run(t.Context(), "test", append([]string{"make", "video", filepath.Join(dir, "talk.json"), "-style", "sketchbook", "-size", "360", "-fps", "20"}, args...), strings.NewReader(""), &out, &errs)
		return out.String(), errs.String(), code
	}
	out, errs, code := make("-sounds", filepath.Join(dir, "voice"), "-subtitles", "file", "-o", dir)
	if code != 0 || !strings.Contains(out, "without a sound: 2, 4") {
		t.Fatalf("%d: %s%s", code, out, errs)
	}
	film := filepath.Join(dir, "talk.mp4")
	vtt, err := os.ReadFile(filepath.Join(dir, "talk.vtt"))
	if err != nil || !bytes.HasPrefix(vtt, []byte("WEBVTT\n\n")) || !bytes.Contains(vtt, []byte("A &amp; B")) {
		t.Fatalf("%v: %s", err, vtt)
	}
	// What is written is there when it is heard, in the file that anybody plays.
	read, sounds := cues(vtt), heard(t, film)
	if len(read) != 3 || len(sounds) != 2 {
		t.Fatalf("%v, and sounds at %v", read, sounds)
	}
	for i, n := range []int{0, 2} {
		if math.Abs(sounds[i][0]-read[n].from) > .08 {
			t.Errorf("%q is written at %.2f, and heard at %.2f", read[n].text, read[n].from, sounds[i][0])
		}
	}
	if math.Abs(sounds[0][1]-4) > .15 || math.Abs(sounds[1][1]-6) > .15 || math.Abs(read[1].from-(4.9+.3)) > .1 {
		t.Errorf("the stops don't last what is said: %v, %v", read, sounds)
	}
	// The stop with the picture has nothing to hear or to read, and is there for at least three seconds, with the photograph in every frame.
	p, last := probe(t, film), read[2].from-.3+6.9
	if d := p.Streams[0].Duration - last; d < 3 || d > 7 || len(p.Streams) != 2 {
		t.Errorf("the last stop lasts %.2f: %+v", d, p.Streams)
	}
	for _, at := range []float64{last + 1.65, last + 2, p.Streams[0].Duration - .1} {
		if r, g, _ := colourAt(t, film, at, .5, .5); r < 180 || g > 60 {
			t.Errorf("the photograph is not there at %.2f: %d, %d", at, r, g)
		}
	}
	// For a phone, with the words below: the photograph goes on to the edges, and stops where the words are.
	tall := filepath.Join(dir, "tall")
	if out, errs, code := make("-tall", "-subtitles", "picture", "-steps", "3-4", "-o", tall); code != 0 || strings.Contains(out, "without a sound") {
		t.Fatalf("%d: %s%s", code, out, errs)
	}
	film = filepath.Join(tall, "talk.mp4")
	end := probe(t, film)
	if len(end.Streams) != 1 {
		t.Errorf("without sounds it has %+v", end.Streams)
	}
	for y, want := range map[float64]bool{.01: true, .5: true, .97: false} {
		if r, g, _ := colourAt(t, film, end.Streams[0].Duration-.2, .5, y); (r > 180 && g < 60) != want {
			t.Errorf("at %g of the height it is %d, %d", y, r, g)
		}
	}
	if vtt, err := os.ReadFile(filepath.Join(tall, "talk.vtt")); err != nil || len(cues(vtt)) != 1 || cues(vtt)[0].from > .35 {
		t.Errorf("%v: %s", err, vtt)
	}
	for says, args := range map[string][]string{"it has 4 stops, not 5": {"-steps", "4-5"}, "file, or picture": {"-subtitles", "yes"}} {
		if _, errs, code := make(append(args, "-o", dir)...); code == 0 || !strings.Contains(errs, says) {
			t.Errorf("wanted %q, got %s", says, errs)
		}
	}
}

func TestSubtitlesNeedNotes(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	_, c := start(t)
	for says, content := range map[string]string{"the deck has no notes": `{"id": "told", "title": "Quiet", "slides": [{"layout": "title", "title": "Quiet"}]}`, "made of the notes of a deck": spoken} {
		q := api.ExportRequest{Kind: "video", Documents: []string{"told"}, Theme: "light", FPS: 20, Size: 360, Subtitles: "file"}
		e, err := c.Make(t.Context(), api.FilesRequest{ExportRequest: q, Style: "sketchbook", Contents: []json.RawMessage{json.RawMessage(content)}})
		for err == nil && (e.Status == "waiting" || e.Status == "working") {
			e, err = c.Export(t.Context(), e.ID)
		}
		if err != nil || e.Error == nil || !strings.Contains(e.Error.Message, says) {
			t.Errorf("wanted %q, got %v and %+v", says, err, e.Error)
		}
	}
}

// A film of an hour would never be finished. Its length is known before the first frame, so it is refused at once.
func TestAVeryLongTalkIsRefusedAtOnce(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("needs ffmpeg")
	}
	_, c := start(t)
	// Fifteen letters are a second.
	long := `{"id": "long", "title": "Long", "slides": [{"layout": "title", "title": "Long", "notes": "` + strings.Repeat("Fourteen more. ", 31*60) + `"}, {"layout": "close", "title": "The end"}]}`
	try := func(steps ...int) (api.Export, error) {
		e, err := c.Make(t.Context(), api.FilesRequest{ExportRequest: api.ExportRequest{Kind: "video", Documents: []string{"long"}, Theme: "light", FPS: 1, Size: 360, Steps: steps}, Style: "clean", Contents: []json.RawMessage{json.RawMessage(long)}})
		for err == nil && (e.Status == "waiting" || e.Status == "working") {
			e, err = c.Export(t.Context(), e.ID)
		}
		return e, err
	}
	if e, err := try(); err != nil || e.Error == nil || e.Error.Code != "bad-option" || !strings.Contains(e.Error.Message, "it lasts 32 minutes, and 30 are the most") || e.Done > 0 {
		t.Errorf("a talk of more than half an hour: %v, %+v", err, e)
	}
	if e, err := try(2, 2); err != nil || e.Error != nil || len(e.Files) != 1 {
		t.Errorf("a part of it can be made: %v, %+v", err, e.Error)
	}
}
