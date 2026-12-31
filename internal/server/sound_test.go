package server

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
)

const spoken = `{"id": "told", "alt": "Two parts", "nodes": [{"id": "a", "kind": "sun", "at": [0, 0], "label": "Sun"}, {"id": "b", "kind": "sea", "at": [2, 0], "label": "Sea"}], "edges": [], "tall": {"at": {"a": [0, 0], "b": [0, 1]}},
 "steps": [{"say": ["One"], "show": ["a"]}, {"say": ["Two two"], "show": ["b"], "hold": 9}, {"say": ["Three three three"], "move": {"b": [1, 0]}}, {"say": ["Four"]}]}`

func saying(t *testing.T, step int, seconds, height float64) api.Sound {
	t.Helper()
	b, err := exec.Command("ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", fmt.Sprintf("aevalsrc='%g*sin(2*PI*440*t)':s=24000:d=%g", height, seconds), "-f", "mp3", "pipe:1").Output()
	if err != nil {
		t.Fatal(err)
	}
	return api.Sound{Step: step, Data: b}
}

// filmed makes a video and gives its path.
func filmed(t *testing.T, c *api.Client, q api.ExportRequest) string {
	t.Helper()
	q.Kind, q.Documents, q.Theme, q.FPS, q.Size = "video", []string{"told"}, "light", 20, 360
	e, err := c.Make(t.Context(), api.FilesRequest{ExportRequest: q, Style: "sketchbook", Contents: []json.RawMessage{json.RawMessage(spoken)}})
	if err != nil {
		t.Fatal(err)
	}
	for e.Status == "waiting" || e.Status == "working" {
		if e, err = c.Export(t.Context(), e.ID); err != nil {
			t.Fatal(err)
		}
	}
	if e.Error != nil {
		t.Fatal(e.Error)
	}
	path := filepath.Join(t.TempDir(), "it.mp4")
	b, err := c.File(t.Context(), e.ID, e.Files[0].Path)
	if err != nil || os.WriteFile(path, b, 0o600) != nil {
		t.Fatal(err)
	}
	return path
}

type probed struct {
	Streams []struct {
		Type     string `json:"codec_type"`
		Codec    string `json:"codec_name"`
		Channels int
		Duration float64 `json:"duration,string"`
		Start    float64 `json:"start_time,string"`
	}
}

func probe(t *testing.T, path string) (p probed) {
	t.Helper()
	b, err := exec.Command("ffprobe", "-loglevel", "error", "-show_streams", "-of", "json", path).Output()
	if err != nil || json.Unmarshal(b, &p) != nil {
		t.Fatal(err)
	}
	return p
}

// seen is when the words above the drawing change, in seconds.
func seen(t *testing.T, path string) (out []float64) {
	t.Helper()
	const n = 64 * 8
	b, err := exec.Command("ffmpeg", "-loglevel", "error", "-i", path, "-vf", "crop=iw:ih/9:0:0,scale=64:8", "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1").Output()
	if err != nil {
		t.Fatal(err)
	}
	for f := 1; f < len(b)/n; f++ {
		sum := 0
		for i := range n {
			d := int(b[f*n+i]) - int(b[(f-1)*n+i])
			sum += d * d
		}
		if sum > 2000 {
			out = append(out, float64(f)/20)
		}
	}
	return out
}

// heard is when each sound begins, how long it is and how high it goes, in the file that anybody plays.
func heard(t *testing.T, path string) (out [][3]float64) {
	t.Helper()
	b, err := exec.Command("ffmpeg", "-loglevel", "error", "-i", path, "-map", "0:a", "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1").Output()
	if err != nil {
		t.Fatal(err)
	}
	last := -8000
	for i := 0; i+1 < len(b); i += 2 {
		x, k := math.Abs(float64(int16(binary.LittleEndian.Uint16(b[i:])))), i/2
		if x < 600 {
			continue
		}
		if k-last > 2000 {
			out = append(out, [3]float64{float64(k) / 8000})
		}
		at := &out[len(out)-1]
		at[1], at[2], last = float64(k)/8000-at[0], max(at[2], x), k
	}
	return out
}

func TestAStepLastsWhatIsSaid(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	if _, err := exec.LookPath("ffprobe"); err != nil {
		t.Skip("needs ffmpeg")
	}
	_, c := start(t)
	// A long one, a short one in place of a long hold, one that ends before its movement, and a step that says nothing.
	path := filmed(t, c, api.ExportRequest{Sounds: []api.Sound{saying(t, 1, 6, .05), saying(t, 2, 2, .9), saying(t, 3, .5, .3)}})
	p := probe(t, path)
	if len(p.Streams) != 2 || p.Streams[0].Codec != "h264" || p.Streams[1].Codec != "aac" || p.Streams[1].Channels != 1 {
		t.Fatalf("it has %+v", p.Streams)
	}
	if d := p.Streams[0].Duration - p.Streams[1].Duration; math.Abs(d) > .05 || p.Streams[0].Start != 0 || p.Streams[1].Start != 0 {
		t.Errorf("the picture and the sound are not as long as each other: %+v", p.Streams)
	}
	words, sounds := seen(t, path), heard(t, path)
	if len(words) != 3 || len(sounds) != 3 {
		t.Fatalf("the words change at %v, and there are sounds at %v", words, sounds)
	}
	for i, at := range append([]float64{0}, words[:2]...) {
		if d := sounds[i][0] - at; d < .25 || d > .4 {
			t.Errorf("step %d begins at %.2f, and its sound at %.2f", i+1, at, sounds[i][0])
		}
	}
	for i, want := range []float64{6, 2, .5} {
		if math.Abs(sounds[i][1]-want) > .15 {
			t.Errorf("the sound of step %d lasts %.2f, not %.2f", i+1, sounds[i][1], want)
		}
	}
	if a, b := words[0], words[1]-words[0]; math.Abs(a-6.9) > .3 || math.Abs(b-2.9) > .3 {
		t.Errorf("the steps last %.2f and %.2f, and what is said takes 6 and 2", a, b)
	}
	if last := words[2] - words[1]; last < 3 || last > 4 {
		t.Errorf("a step that moves for longer than it speaks lasts %.2f", last)
	}
	for _, s := range sounds[1:2] {
		if by := 20 * math.Log10(s[2]/sounds[0][2]); math.Abs(by) > 1.5 {
			t.Errorf("one is %.1f dB louder than another", by)
		}
	}
	// Only some steps, with the sound of the ones that are there.
	some := filmed(t, c, api.ExportRequest{Steps: []int{2, 3}, Tall: true, Sounds: []api.Sound{saying(t, 1, 6, .05), saying(t, 2, 2, .9)}})
	if s := heard(t, some); len(s) != 1 || s[0][0] < .25 || s[0][0] > .4 {
		t.Errorf("from the second step on it is heard at %v", s)
	}
	// Without sounds there is none, and each step lasts what it did.
	quiet := filmed(t, c, api.ExportRequest{})
	if p := probe(t, quiet); len(p.Streams) != 1 || math.Abs(p.Streams[0].Duration-28.5) > .06 {
		t.Errorf("without sounds it has %+v", p.Streams)
	}
}

func TestBadSoundsAreToldAtOnce(t *testing.T) {
	_, c := start(t)
	mp3 := append([]byte("ID3\x04"), make([]byte, 99)...)
	for says, q := range map[string]api.ExportRequest{
		"step 2 is not a sound":  {Kind: "video", Sounds: []api.Sound{{Step: 1, Data: mp3}, {Step: 2, Data: []byte("#EXTM3U and an address")}}},
		"step 1 is empty":        {Kind: "video", Sounds: []api.Sound{{Step: 1}}},
		"two sounds for step 1":  {Kind: "video", Sounds: []api.Sound{{Step: 1, Data: mp3}, {Step: 1, Data: mp3}}},
		"of which step":          {Kind: "video", Sounds: []api.Sound{{Data: mp3}}},
		"use steps":              {Kind: "video", From: 2, Sounds: []api.Sound{{Step: 1, Data: mp3}}},
		"only the video":         {Kind: "material", Sounds: []api.Sound{{Step: 1, Data: mp3}}},
		"the first and the last": {Kind: "video", Steps: []int{3, 2}},
	} {
		q.Documents, q.Theme, q.FPS, q.Size = []string{"told"}, "light", 20, 360
		_, err := c.Make(t.Context(), api.FilesRequest{ExportRequest: q, Style: "sketchbook", Contents: []json.RawMessage{json.RawMessage(spoken)}})
		if err == nil || !strings.Contains(err.Error(), says) {
			t.Errorf("wanted %q, got %v", says, err)
		}
	}
}
