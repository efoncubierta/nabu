// Package video turns the frames of a scene into a film, with ffmpeg.
package video

import (
	"context"
	"fmt"
	"math"
	"sync"
)

// Times lists the moment each frame shows. The end is not included, so
// clips that follow each other don't repeat a frame.
func Times(from, to float64, fps int) ([]float64, error) {
	if fps < 1 || from < 0 || to <= from {
		return nil, fmt.Errorf("need 0 <= from < to and fps >= 1, got from %g, to %g, fps %d", from, to, fps)
	}
	n := int(math.Round((to - from) * float64(fps)))
	if n < 1 {
		return nil, fmt.Errorf("%g to %g seconds is shorter than one frame", from, to)
	}
	times := make([]float64, n)
	for i := range times {
		times[i] = from + float64(i)/float64(fps)
	}
	return times, nil
}

// Painter draws a moment as a PNG.
type Painter interface {
	Frame(ctx context.Context, seconds float64) ([]byte, error)
}

// Render shares the frames out between painters and passes them to write in
// order. At most a few frames per painter wait in memory.
func Render(ctx context.Context, times []float64, painters []Painter, write func(i int, png []byte) error) error {
	ctx, stop := context.WithCancelCause(ctx)
	defer stop(nil)
	done := make([]chan []byte, len(times))
	for i := range done {
		done[i] = make(chan []byte, 1)
	}
	room := make(chan struct{}, 3*len(painters))
	jobs := make(chan int)

	var wg sync.WaitGroup
	wg.Go(func() {
		defer close(jobs)
		for i := range times {
			select {
			case room <- struct{}{}:
			case <-ctx.Done():
				return
			}
			select {
			case jobs <- i:
			case <-ctx.Done():
				return
			}
		}
	})
	for _, p := range painters {
		wg.Go(func() {
			for i := range jobs {
				png, err := p.Frame(ctx, times[i])
				if err != nil {
					stop(fmt.Errorf("frame %d at %.3f s: %w", i, times[i], err))
					return
				}
				done[i] <- png
			}
		})
	}
	defer wg.Wait()
	for i := range times {
		select {
		case png := <-done[i]:
			if err := write(i, png); err != nil {
				stop(err)
				return err
			}
			<-room
		case <-ctx.Done():
			return context.Cause(ctx)
		}
	}
	return nil
}
