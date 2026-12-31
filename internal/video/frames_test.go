package video

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"
	"testing"
	"time"
)

func TestFrameTimes(t *testing.T) {
	times, err := Times(15.5, 25.5, 60)
	if err != nil || len(times) != 600 {
		t.Fatalf("got %d frames, %v", len(times), err)
	}
	if times[0] != 15.5 || times[60] != 16.5 || times[599] >= 25.5 {
		t.Errorf("wrong times: %v %v %v", times[0], times[60], times[599])
	}
	next, _ := Times(25.5, 26, 60)
	if gap := next[0] - times[599]; gap < 1.0/60-1e-9 || gap > 1.0/60+1e-9 {
		t.Errorf("clips don't join up: gap %v", gap)
	}
	for _, bad := range [][3]float64{{5, 5, 60}, {5, 1, 60}, {-1, 1, 60}, {0, 1, 0}, {0, .001, 60}} {
		if _, err := Times(bad[0], bad[1], int(bad[2])); err == nil {
			t.Errorf("%v should fail", bad)
		}
	}
}

type fake struct{ failAt float64 }

func (f fake) Frame(ctx context.Context, s float64) ([]byte, error) {
	time.Sleep(time.Duration(rand.IntN(300)) * time.Microsecond)
	if s == f.failAt {
		return nil, errors.New("no")
	}
	return fmt.Append(nil, s), nil
}

func TestRenderKeepsOrder(t *testing.T) {
	times, _ := Times(0, 5, 60)
	var got []string
	err := Render(t.Context(), times, []Painter{fake{-1}, fake{-1}, fake{-1}, fake{-1}}, func(i int, b []byte) error {
		if i != len(got) {
			t.Fatalf("frame %d came at position %d", i, len(got))
		}
		got = append(got, string(b))
		return nil
	})
	want := make([]string, len(times))
	for i, s := range times {
		want[i] = fmt.Sprint(s)
	}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("frames out of order or missing: %v", err)
	}
}

func TestRenderStopsOnError(t *testing.T) {
	times, _ := Times(0, 5, 60)
	ok := func(int, []byte) error { return nil }
	if err := Render(t.Context(), times, []Painter{fake{2}, fake{2}}, ok); err == nil {
		t.Error("a failed frame must fail the export")
	}
	full := errors.New("disk full")
	if err := Render(t.Context(), times, []Painter{fake{-1}, fake{-1}}, func(i int, _ []byte) error {
		if i == 9 {
			return full
		}
		return nil
	}); !errors.Is(err, full) {
		t.Errorf("got %v", err)
	}
}

func TestWhatStandsStillIsTheSamePicture(t *testing.T) {
	all := [][2]float64{{.5, 1}, {1, 2}, {3, 9}}
	for at, want := range map[[2]float64]bool{{.4, .5}: false, {.5, .6}: true, {.9, 1}: false, {1, 1.1}: true, {2, 2.1}: false, {2.9, 3}: false, {3, 3.1}: true, {8.9, 9}: false} {
		if still(all, at[0], at[1]) != want {
			t.Errorf("from %g to %g: %v", at[0], at[1], !want)
		}
	}
}
