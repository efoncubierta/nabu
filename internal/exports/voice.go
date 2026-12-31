package exports

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"maps"
	"os"
	"slices"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/needs"
	"github.com/efoncubierta/nabu/internal/sound"
)

// filming is what the page is told of a video. Said has the seconds of the sound of each step.
type filming struct {
	From    int       `json:"from,omitempty"`
	To      int       `json:"to,omitempty"`
	Said    []float64 `json:"said,omitempty"`
	Tall    bool      `json:"tall,omitempty"`
	Written bool      `json:"written,omitempty"` // the notes, below the slide
}

// filmed is what the page answers: the seconds that are filmed, and when each step or stop begins.
type filmed struct {
	Wrong     string
	From, To  float64
	Steps     []float64
	Still     [][2]float64 // from when to when nothing changes
	Subtitles []subtitle
}

// silent has the steps of the video without a sound, if others have one. It is usually a file that was forgotten.
func (v spoken) silent(f filmed) (out []int) {
	for i, at := range f.Steps {
		if _, ok := v[i+1]; !ok && len(v) > 0 && at >= f.From && at < f.To {
			out = append(out, i+1)
		}
	}
	return out
}

// lead is how long after its step a sound begins, as LEAD in packages/engine/src/filming.ts. A test compares them.
const lead = .3

// spoken are the sounds of a video, by step.
type spoken map[int]sound.Clip

// listen opens the sounds, and makes all of them as loud as each other.
func listen(ctx context.Context, all []api.Sound) (spoken, error) {
	out, sum := spoken{}, 0.
	for _, s := range all {
		c, err := sound.Read(ctx, s.Data)
		if errors.Is(err, sound.ErrNoFFmpeg) {
			return nil, &api.Error{Code: "no-ffmpeg", Message: needs.How(needs.FFmpeg)}
		} else if ctx.Err() != nil {
			return nil, context.Cause(ctx)
		} else if err != nil {
			return nil, badSound(s.Step, err)
		}
		if sum += c.Seconds(); sum > sound.Longest {
			return nil, &api.Error{Code: "bad-sound", Message: fmt.Sprintf("the sounds last more than %d minutes: make two videos", sound.Longest/60)}
		}
		out[s.Step] = c
	}
	sound.Even(slices.Collect(maps.Values(out)))
	return out, nil
}

func badSound(step int, err error) *api.Error {
	return &api.Error{Status: 400, Code: "bad-sound", Message: fmt.Sprintf("the sound of step %d %s", step, err)}
}

// CheckSounds says what is wrong with some sounds before anything is made.
func CheckSounds(all []api.Sound) error {
	seen := map[int]bool{}
	for _, s := range all {
		if s.Step < 1 || s.Step > 1000 {
			return &api.Error{Status: 400, Code: "bad-sound", Message: "a sound says of which step it is, counting from 1"}
		}
		if seen[s.Step] {
			return &api.Error{Status: 400, Code: "bad-sound", Message: fmt.Sprintf("there are two sounds for step %d", s.Step)}
		}
		seen[s.Step] = true
		if err := sound.Check(s.Data); err != nil {
			return badSound(s.Step, err)
		}
	}
	return nil
}

// lasts has the seconds of each step, and 0 for one without a sound.
func (v spoken) lasts() []float64 {
	out := []float64{}
	for step, c := range v {
		for len(out) < step {
			out = append(out, 0)
		}
		out[step-1] = c.Seconds()
	}
	return out
}

// write writes what is heard in a video of some seconds. A step that is not filmed is not heard.
func (v spoken) write(path string, f filmed, seconds float64) error {
	var all []sound.Placed
	for step, c := range v {
		if at := f.Steps[step-1]; at >= f.From && at < f.To {
			all = append(all, sound.Placed{Clip: c, At: at - f.From + lead})
		}
	}
	to, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	b := bufio.NewWriter(to)
	return errors.Join(sound.Write(b, all, seconds), b.Flush(), to.Close())
}
