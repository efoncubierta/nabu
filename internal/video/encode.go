package video

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"sort"
	"strconv"
	"strings"
	"syscall"
)

// Options of a film.
type Options struct {
	Out           string
	Width, Height int // in pixels; both even
	FPS, CRF      int // CRF is the quality: lower is better and bigger
	Done          func(frames, all int)
	Sound         string       // a WAV that is as long as the film, or nothing
	Still         [][2]float64 // from when to when nothing changes, in order: one picture is drawn for all of it
}

// ErrNoEncoder means ffmpeg is missing.
var ErrNoEncoder = errors.New("ffmpeg is not installed")

// Write films the times with the painters. The sum is of every frame in order, so two films can be compared.
func Write(ctx context.Context, times []float64, painters []Painter, o Options) (sum []byte, err error) {
	enc, err := startEncoder(ctx, o)
	if err != nil {
		return nil, err
	}
	all, drawn, many, n := sha256.New(), []float64{}, []int{}, 0
	for i, t := range times {
		if i > 0 && still(o.Still, times[i-1], t) {
			many[len(many)-1]++
		} else {
			drawn, many = append(drawn, t), append(many, 1)
		}
	}
	err = Render(ctx, drawn, painters, func(i int, png []byte) error {
		if i == 0 {
			if w, h := pngSize(png); w != o.Width || h != o.Height {
				return fmt.Errorf("Chrome drew %d by %d, wanted %d by %d", w, h, o.Width, o.Height)
			}
		}
		for range many[i] {
			all.Write(png)
			if _, err := enc.in.Write(png); err != nil {
				return err
			}
			if n++; o.Done != nil {
				o.Done(n, len(times))
			}
		}
		return nil
	})
	return all.Sum(nil), enc.finish(err)
}

// still says whether nothing changes between two moments.
func still(all [][2]float64, a, b float64) bool {
	i := sort.Search(len(all), func(i int) bool { return all[i][1] > b })
	return i < len(all) && a >= all[i][0]
}

func pngSize(b []byte) (w, h int) {
	if len(b) < 24 {
		return 0, 0
	}
	n := func(i int) int { return int(b[i])<<24 | int(b[i+1])<<16 | int(b[i+2])<<8 | int(b[i+3]) }
	return n(16), n(20)
}

type encoder struct {
	cmd        *exec.Cmd
	in         io.WriteCloser
	log        bytes.Buffer
	part, dest string
}

func startEncoder(ctx context.Context, o Options) (*encoder, error) {
	e := &encoder{dest: o.Out, part: strings.TrimSuffix(o.Out, ".mp4") + ".part.mp4"}
	args := []string{"-hide_banner", "-loglevel", "error", "-y",
		"-f", "image2pipe", "-c:v", "png", "-framerate", strconv.Itoa(o.FPS), "-i", "-"}
	if o.Sound != "" { // AAC in one channel, which every browser and phone plays
		args = append(args, "-f", "wav", "-i", o.Sound, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "96k")
	}
	args = append(args,
		// Screens are sRGB; say so and convert with the HD matrix, or players shift the colours.
		"-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
		"-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
		"-c:v", "libx264", "-preset", "medium", "-tune", "animation", "-crf", strconv.Itoa(o.CRF),
		"-movflags", "+faststart", e.part)
	e.cmd = exec.CommandContext(ctx, "ffmpeg", args...)
	e.cmd.Stderr = &e.log
	var err error
	if e.in, err = e.cmd.StdinPipe(); err != nil {
		return nil, err
	}
	if err := e.cmd.Start(); errors.Is(err, exec.ErrNotFound) {
		return nil, ErrNoEncoder
	} else if err != nil {
		return nil, err
	}
	return e, nil
}

// finish closes the video, and only gives it its real name if everything worked.
func (e *encoder) finish(failed error) error {
	e.in.Close()
	err := e.cmd.Wait()
	// Frames that stop make ffmpeg fail too, and then its words only hide why. A broken pipe is the other way round.
	if err != nil && e.log.Len() > 0 && (failed == nil || errors.Is(failed, syscall.EPIPE) || errors.Is(failed, os.ErrClosed)) {
		err, failed = fmt.Errorf("ffmpeg: %s", strings.TrimSpace(e.log.String())), nil
	}
	if failed != nil {
		err = failed
	}
	if err != nil {
		os.Remove(e.part)
		return err
	}
	return os.Rename(e.part, e.dest)
}
