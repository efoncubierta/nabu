package sound

import (
	"bytes"
	"encoding/binary"
	"errors"
	"fmt"
	"math"
	"os/exec"
	"strings"
	"testing"
)

func need(t *testing.T) {
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("needs ffmpeg")
	}
}

// tone is a sound of some seconds with silence before it, as a file.
func tone(t *testing.T, kind string, quiet, seconds, height float64) []byte {
	t.Helper()
	args := []string{"-loglevel", "error", "-f", "lavfi", "-i", fmt.Sprintf("aevalsrc='if(lt(t,%g),0,%g*sin(2*PI*440*t))':s=24000:d=%g", quiet, height, quiet+seconds)}
	args = append(args, "-f", kind, "pipe:1")
	b, err := exec.Command("ffmpeg", args...).Output()
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestReadsWhatPeopleHave(t *testing.T) {
	need(t)
	for _, kind := range []string{"mp3", "wav", "ogg"} {
		c, err := Read(t.Context(), tone(t, kind, .7, 1.5, .4))
		if err != nil {
			t.Errorf("%s: %v", kind, err)
			continue
		}
		if got := c.Seconds(); math.Abs(got-1.5) > .25 {
			t.Errorf("%s: %.2f seconds are left of 1.5, without the silence before them", kind, got)
		}
	}
}

func TestRefusesWhatIsNoSound(t *testing.T) {
	need(t)
	whole := tone(t, "wav", 0, 1, .4)
	binary.LittleEndian.PutUint32(whole[4:], uint32(len(whole)-8)) // through a pipe, ffmpeg couldn't say
	list := []byte("ffconcat version 1.0\nfile /etc/passwd\n")
	for name, c := range map[string]struct {
		file []byte
		says string
	}{
		"nothing":               {nil, "is empty"},
		"a text":                {[]byte("hello, this is not a sound"), "is not a sound"},
		"a list of files":       {list, "is not a sound"},
		"a picture":             {[]byte("\x89PNG\r\n\x1a\n and so on"), "is not a sound"},
		"half of one":           {whole[:len(whole)/2], "is not whole"},
		"a start and no more":   {append([]byte("ID3\x04\x00\x00\x00\x00\x00\x00"), bytes.Repeat([]byte("no"), 500)...), "can't be opened"},
		"only silence":          {tone(t, "wav", 0, 1, 0), "nothing to hear"},
		"longer than a step is": {tone(t, "mp3", 0, Long+2, .3), "lasts more than"},
		"too heavy":             {make([]byte, Heavy+1), "are the most"},
	} {
		if _, err := Read(t.Context(), c.file); err == nil || !strings.Contains(err.Error(), c.says) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// The way to measure is that of ffmpeg, which many have tried.
func TestLoudAsFFmpegSays(t *testing.T) {
	need(t)
	c, err := Read(t.Context(), tone(t, "wav", 0, 4, .25))
	if err != nil {
		t.Fatal(err)
	}
	if got, want := loud(c), measured(t, c); math.Abs(got-want) > .2 {
		t.Errorf("%.2f LUFS, and ffmpeg says %.2f", got, want)
	}
}

func measured(t *testing.T, c Clip) (lufs float64) {
	t.Helper()
	var file bytes.Buffer
	if err := Write(&file, []Placed{{c, 0}}, c.Seconds()); err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("ffmpeg", "-hide_banner", "-i", "pipe:0", "-af", "ebur128", "-f", "null", "-")
	cmd.Stdin = &file
	said, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatal(err)
	}
	all := string(said)
	if _, err := fmt.Sscanf(all[strings.LastIndex(all, "I:")+2:], "%f", &lufs); err != nil {
		t.Fatal(err, all)
	}
	return lufs
}

func wave(seconds, height float64) Clip {
	c := make(Clip, int(seconds*Rate))
	for i := range c {
		c[i] = float32(height * math.Sin(2*math.Pi*300*float64(i)/Rate))
	}
	return c
}

func TestAllAsLoudAsEachOther(t *testing.T) {
	sudden := wave(2, .1)
	sudden[Rate] = .9 // a knock on the table
	all := []Clip{wave(2, .01), wave(2, .9), wave(.2, .3), sudden}
	Even(all)
	for i, c := range all {
		if math.Abs(loud(c)-loud(all[0])) > .5 && i != 2 { // one shorter than what is measured says less
			t.Errorf("clip %d is at %.1f, and the first at %.1f", i, loud(c), loud(all[0]))
		}
		for _, x := range c {
			if math.Abs(float64(x)) > .85 {
				t.Fatalf("clip %d goes up to %v", i, x)
			}
		}
	}
	if l := loud(all[0]); l < least-1 || l > even+1 {
		t.Errorf("%.1f LUFS", l)
	}
}

func TestATrackWithoutClicksWhereItShouldBe(t *testing.T) {
	flat := make(Clip, Rate/2) // the worst there is: it starts and ends at its highest
	for i := range flat {
		flat[i] = .8
	}
	var file bytes.Buffer
	if err := Write(&file, []Placed{{flat, .3}, {flat, 1.5}, {flat, 9}}, 2.25); err != nil {
		t.Fatal(err)
	}
	track := make([]int16, int(2.25*Rate))
	if b := file.Bytes()[44:]; len(b) != 2*len(track) {
		t.Fatalf("%d bytes for %d samples", len(b), len(track))
	}
	binary.Read(bytes.NewReader(file.Bytes()[44:]), binary.LittleEndian, track)
	at := func(s float64) int { return int(s * Rate) }
	if track[at(.3)-1] != 0 || track[at(.35)] == 0 || track[at(.8)+1] != 0 || track[at(1.5)-1] != 0 || track[at(1.55)] == 0 {
		t.Error("a sound is not where it was put")
	}
	for i := 1; i < len(track); i++ {
		if d := int(track[i]) - int(track[i-1]); d > 100 || d < -100 {
			t.Fatalf("it jumps by %d at %.4f s", d, float64(i)/Rate)
		}
	}
}

func TestNoFFmpegIsSaid(t *testing.T) {
	t.Setenv("PATH", "")
	if _, err := Read(t.Context(), append([]byte("ID3\x04"), make([]byte, 99)...)); !errors.Is(err, ErrNoFFmpeg) {
		t.Error(err)
	}
}
