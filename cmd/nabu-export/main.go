// Command nabu-export makes pictures and videos of scenes. The nabu command runs it.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"time"

	browser "github.com/efoncubierta/nabu/internal/chrome"
	films "github.com/efoncubierta/nabu/internal/video"
)

func main() {
	commands := map[string]func(context.Context, []string) error{"image": image, "video": video}
	var run func(context.Context, []string) error
	if len(os.Args) > 1 {
		run = commands[os.Args[1]]
	}
	if run == nil {
		fmt.Fprintln(os.Stderr, "usage: nabu image|video [flags]   (nabu image -h lists them)")
		os.Exit(2)
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	if err := run(ctx, os.Args[2:]); err != nil {
		fmt.Fprintln(os.Stderr, "nabu:", err)
		os.Exit(1)
	}
}

// find fills in the project if there is only one that has been built.
func find(project *string, page string) error {
	if *project != "" || page != "" {
		return nil
	}
	built, err := filepath.Glob(filepath.Join("dist", "*", "site", "stage.html"))
	if err != nil {
		return err
	}
	var names []string
	for _, b := range built {
		names = append(names, filepath.Base(filepath.Dir(filepath.Dir(b))))
	}
	switch len(names) {
	case 0:
		return errors.New("nothing is built here (run nabu build first?)")
	case 1:
		*project = names[0]
		return nil
	}
	return fmt.Errorf("say which project, with -project: %s", strings.Join(names, ", "))
}

func video(ctx context.Context, args []string) error {
	f := flag.NewFlagSet("video", flag.ExitOnError)
	project := f.String("project", "", "project the scene belongs to (default the only one there is)")
	page := f.String("page", "", "page to film; it must define window.ready and window.seek(seconds) (default dist/<project>/site/stage.html)")
	scene := f.String("scene", "", "scene to show, such as water/the-water-cycle")
	theme := f.String("theme", "light", "light or dark")
	from := f.Float64("from", 0, "first moment, in seconds")
	to := f.Float64("to", 10, "last moment, in seconds")
	fps := f.Int("fps", 60, "frames per second")
	width := f.Int("width", 1920, "video width")
	height := f.Int("height", 1080, "video height")
	tabs := f.Int("tabs", 6, "browser tabs drawing at once")
	crf := f.Int("crf", 16, "quality: lower is better and bigger")
	out := f.String("out", "", "output file (default dist/<project>/video/<scene>-<theme>.mp4)")
	chromePath := f.String("chrome", "", "Chrome to use (default the one that is installed)")
	f.Parse(args)

	if *theme != "light" && *theme != "dark" {
		return fmt.Errorf("theme must be light or dark, not %q", *theme)
	}
	if *tabs < 1 || *width < 2 || *height < 2 || *width%2+*height%2 != 0 {
		return fmt.Errorf("need at least one tab, and an even width and height")
	}
	if *scene == "" && *page == "" {
		return errors.New("say which scene, with -scene")
	}
	times, err := films.Times(*from, *to, *fps)
	if err != nil {
		return err
	}
	if err := find(project, *page); err != nil {
		return err
	}
	if *page == "" {
		*page = filepath.Join("dist", *project, "site", "stage.html")
	}
	path, err := filepath.Abs(*page)
	if err != nil {
		return err
	}
	if _, err := os.Stat(path); err != nil {
		return fmt.Errorf("%w (run nabu build first?)", err)
	}
	if *out == "" {
		*out = filepath.Join("dist", *project, "video", *scene+"-"+*theme+".mp4")
	}
	if err := os.MkdirAll(filepath.Dir(*out), 0o755); err != nil {
		return err
	}
	address := url.URL{Scheme: "file", Path: path, RawQuery: url.Values{"scene": {*scene}, "theme": {*theme}}.Encode()}

	// Scenes are drawn for a page whose short side is 720.
	scale := float64(min(*width, *height)) / 720
	size := browser.Size{Width: int(float64(*width)/scale + .5), Height: int(float64(*height)/scale + .5), Scale: scale}

	began := time.Now()
	chrome, err := browser.Start(*chromePath)
	if err != nil {
		return err
	}
	defer chrome.Close()
	painters := make([]films.Painter, *tabs)
	for i := range painters {
		if painters[i], err = chrome.Open(ctx, address.String(), size); err != nil {
			return err
		}
	}
	opened := time.Since(began)
	sum, err := films.Write(ctx, times, painters, films.Options{Out: *out, Width: *width, Height: *height, FPS: *fps, CRF: *crf})
	if err != nil {
		return err
	}
	drawing := time.Since(began) - opened
	info, err := os.Stat(*out)
	if err != nil {
		return err
	}
	fmt.Printf("%s: %d frames, %.1f MB\n%.1f s to open, %.1f s to draw and encode (%.0f ms a frame)\nframes sha256 %x\n",
		*out, len(times), float64(info.Size())/1e6, opened.Seconds(), drawing.Seconds(), float64(drawing.Milliseconds())/float64(len(times)), sum[:8])
	return nil
}
