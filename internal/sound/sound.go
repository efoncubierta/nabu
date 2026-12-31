// Package sound reads what somebody says for each step of a video, and puts all of it in one track. It asks no network and makes no voice: whoever wants a video brings the files.
package sound

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"math"
	"os/exec"
	"strings"
	"time"
)

const (
	Rate    = 48000    // samples in a second
	Heavy   = 10 << 20 // bytes of a file, at most
	Long    = 120      // seconds of one, at most
	Longest = 20 * 60  // seconds of all of them together: they are in memory while the track is made
)

const (
	even    = -18. // how loud each is, in LUFS: what one hears from a phone without turning it up. It is one channel
	least   = -26. // and never less than this because of a file with a sudden peak
	silent  = -55. // below this there is nobody to hear
	ceiling = -1.5 // dB of the highest peak. What the encoder adds needs some room
	near    = -45. // dB below its loudest moment, what comes before and after the words is silence
	before  = .04  // seconds of that silence that stay, so that a soft first letter is not cut
	after   = .12  //
	fadeIn  = .01  // seconds
	fadeOut = .04  //
	moment  = 480  // samples: 10 ms
)

// ErrNoFFmpeg means it is missing.
var ErrNoFFmpeg = errors.New("ffmpeg is not installed")

// Clip is one sound, in one channel, without the silence around it.
type Clip []float32

// Seconds is how long it lasts.
func (c Clip) Seconds() float64 { return float64(len(c)) / Rate }

// Kind is what ffmpeg calls the format of a file, by how it begins, or nothing if it is not one of those that are read.
func Kind(b []byte) string {
	switch {
	case len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WAVE":
		return "wav"
	case len(b) >= 4 && string(b[:4]) == "OggS":
		return "ogg"
	case len(b) >= 4 && (string(b[:3]) == "ID3" || b[0] == 0xff && b[1]&0xe0 == 0xe0 && b[1]&0x06 == 0x02): // layer III
		return "mp3"
	}
	return ""
}

// Check says what is wrong with a file, as far as one can tell without opening it.
func Check(b []byte) error {
	if len(b) == 0 {
		return errors.New("is empty")
	}
	if len(b) > Heavy {
		return fmt.Errorf("has %d MB, and %d are the most", len(b)>>20, Heavy>>20)
	}
	kind := Kind(b)
	if kind == "" {
		return errors.New("is not a sound in MP3, WAV or Ogg")
	}
	// A programme that writes as it goes doesn't know the size, and says 0 or all ones.
	if n := binary.LittleEndian.Uint32(b[4:]); kind == "wav" && n != 0 && n < math.MaxUint32-8 && int(n) > len(b) {
		return errors.New("is not whole")
	}
	return nil
}

// Read opens a file that anybody may have made. ffmpeg is told what it is and gets it through a pipe, so nothing in it can make it open another file or an address.
func Read(ctx context.Context, b []byte) (Clip, error) {
	if err := Check(b); err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeoutCause(ctx, 30*time.Second, errors.New("takes too long to open"))
	defer cancel()
	cmd := exec.CommandContext(ctx, "ffmpeg", "-hide_banner", "-loglevel", "error", "-threads", "1",
		"-protocol_whitelist", "pipe", "-codec_whitelist", "mp3float,mp3,vorbis,opus,flac,pcm_u8,pcm_s16le,pcm_s24le,pcm_s32le,pcm_f32le",
		"-f", Kind(b), "-i", "pipe:0", "-map", "0:a:0", "-vn", "-sn", "-dn", "-map_metadata", "-1",
		"-t", fmt.Sprint(Long+1), "-ac", "1", "-ar", fmt.Sprint(Rate), "-f", "f32le", "pipe:1")
	var out, said bytes.Buffer
	cmd.Stdin, cmd.Stdout, cmd.Stderr = bytes.NewReader(b), &out, &said
	if err := cmd.Run(); errors.Is(err, exec.ErrNotFound) {
		return nil, ErrNoFFmpeg
	} else if ctx.Err() != nil {
		return nil, context.Cause(ctx)
	} else if err != nil && out.Len() == 0 || out.Len() < 4 {
		return nil, errors.New("can't be opened: it is damaged, or it holds something else")
	} else if err != nil {
		first, _, _ := strings.Cut(strings.TrimSpace(said.String()), "\n")
		return nil, fmt.Errorf("is damaged: %s", first)
	}
	all := make(Clip, out.Len()/4)
	if err := binary.Read(&out, binary.LittleEndian, []float32(all)); err != nil {
		return nil, err
	}
	if all.Seconds() > Long {
		return nil, fmt.Errorf("lasts more than %d seconds: give the step fewer words, or make two of it", Long)
	}
	for i, x := range all {
		if x != x || x > 8 || x < -8 { // not a number, or nothing that a sound has
			all[i] = 0
		}
	}
	if loud(all) < silent {
		return nil, errors.New("has nothing to hear")
	}
	return trimmed(all), nil
}

// trimmed takes away the silence around the words, so that a breath is as long in every step, whoever made the files.
func trimmed(c Clip) Clip {
	power := func(at int) (sum float64) {
		for _, x := range c[at:min(len(c), at+moment)] {
			sum += float64(x) * float64(x)
		}
		return sum
	}
	top := 0.
	for i := 0; i < len(c); i += moment {
		top = max(top, power(i))
	}
	floor, first, last := top*math.Pow(10, near/10), len(c), 0
	for i := 0; i < len(c); i += moment {
		if power(i) > floor {
			first, last = min(first, i), i+moment
		}
	}
	return c[max(0, first-int(before*Rate)):min(len(c), last+int(after*Rate))]
}

// loud is how loud it sounds, in LUFS: https://www.itu.int/rec/R-REC-BS.1770
func loud(c Clip) float64 {
	const block, hop = Rate * 4 / 10, Rate / 10
	heard, x1, x2, y1, y2, z1, z2 := make([]float64, max(len(c), block)), 0., 0., 0., 0., 0., 0.
	for i, s := range c { // what the ear hears of it: a head, and then less of what is low
		x := float64(s)
		y := 1.53512485958697*x - 2.69169618940638*x1 + 1.19839281085285*x2 + 1.69065929318241*y1 - .73248077421585*y2
		z := y - 2*y1 + y2 + 1.99004745483398*z1 - .99007225036621*z2
		x2, x1, y2, y1, z2, z1 = x1, x, y1, y, z1, z
		heard[i] = z * z
	}
	var parts []float64
	for i := 0; i+block <= len(heard); i += hop {
		sum := 0.
		for _, p := range heard[i : i+block] {
			sum += p
		}
		parts = append(parts, sum/block)
	}
	level := func(p float64) float64 { return -.691 + 10*math.Log10(p) }
	over := func(gate float64) float64 {
		sum, n := 0., 0
		for _, p := range parts {
			if level(p) > gate {
				sum, n = sum+p, n+1
			}
		}
		return level(sum / float64(max(n, 1)))
	}
	return over(max(-70, over(-70)-10)) // the silence between words says nothing of how loud they are
}

// Even makes all of them as loud as each other, without any of them getting too high.
func Even(clips []Clip) {
	is, room, to := make([]float64, len(clips)), make([]float64, len(clips)), even
	for i, c := range clips {
		top := 0.
		for _, x := range c {
			top = max(top, math.Abs(float64(x)))
		}
		is[i] = loud(c)
		room[i] = ceiling - 20*math.Log10(top)
		to = min(to, is[i]+room[i])
	}
	to = max(to, least)
	for i, c := range clips {
		by := float32(math.Pow(10, min(to-is[i], room[i])/20))
		for k := range c {
			c[k] *= by
		}
	}
}

// Placed is a clip and the second of the video in which it begins.
type Placed struct {
	Clip
	At float64
}

// Write writes the track of a video of some seconds, as WAV. Everything goes by the clock of the video and not one after the other, so nothing can drift.
func Write(w io.Writer, all []Placed, seconds float64) error {
	n := int(math.Round(seconds * Rate))
	track := make([]int16, n)
	for _, p := range all {
		in, out := int(fadeIn*Rate), int(fadeOut*Rate)
		for i, x := range p.Clip {
			k := int(math.Round(p.At*Rate)) + i
			if k < 0 || k >= n {
				continue
			}
			soft := min(1, float64(i)/float64(in), float64(len(p.Clip)-1-i)/float64(out))
			track[k] = int16(max(-32768, min(32767, math.Round(float64(track[k])+float64(x)*soft*32767))))
		}
	}
	size := uint32(2 * n)
	head := []any{[]byte("RIFF"), 36 + size, []byte("WAVEfmt "), uint32(16), uint16(1), uint16(1), uint32(Rate), uint32(2 * Rate), uint16(2), uint16(16), []byte("data"), size, track}
	for _, x := range head {
		if err := binary.Write(w, binary.LittleEndian, x); err != nil {
			return err
		}
	}
	return nil
}
