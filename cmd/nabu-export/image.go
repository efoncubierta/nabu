package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	browser "github.com/efoncubierta/nabu/internal/chrome"
)

// still is what the page answers when asked to show a picture.
type still struct {
	Width, Height int
	Alt           string
}

func image(ctx context.Context, args []string) error {
	f := flag.NewFlagSet("image", flag.ExitOnError)
	project := f.String("project", "", "project the scene belongs to (default the only one there is)")
	page := f.String("page", "", "page that draws the scene (default dist/<project>/site/stage.html)")
	scene := f.String("scene", "", "scene to draw, such as context-engineering/one-gateway")
	step := f.Int("step", 0, "step to draw; 0 is the last one")
	all := f.Bool("all", false, "draw every step")
	at := f.Float64("at", -1, "a moment in seconds, instead of a step")
	theme := f.String("theme", "both", "light, dark or both")
	format := f.String("format", "png", "png, svg or both")
	tall := f.Bool("tall", false, "portrait version")
	caption := f.Bool("caption", false, "keep the caption and the full frame")
	scale := f.Float64("scale", 2, "PNG pixels for each pixel of the drawing")
	out := f.String("out", "", "folder to write to (default dist/<project>/images)")
	chromePath := f.String("chrome", "", "Chrome to use (default the one that is installed)")
	f.Parse(args)

	themes, err := choose("theme", *theme, "light", "dark")
	if err != nil {
		return err
	}
	formats, err := choose("format", *format, "png", "svg")
	if err != nil {
		return err
	}
	if *scene == "" {
		return errors.New("say which scene, with -scene")
	}
	if *step < 0 || *scale <= 0 || *scale > 4 {
		return errors.New("step can't be negative, and scale must be between 0 and 4")
	}
	if *at >= 0 && (*all || *step > 0) {
		return errors.New("use -at, -step or -all, not two of them")
	}
	if err := find(project, *page); err != nil {
		return err
	}
	if *page == "" {
		*page = filepath.Join("dist", *project, "site", "stage.html")
	}
	if *out == "" {
		*out = filepath.Join("dist", *project, "images")
	}
	path, err := filepath.Abs(*page)
	if err != nil {
		return err
	}
	if _, err := os.Stat(path); err != nil {
		return fmt.Errorf("%w (run nabu build first?)", err)
	}
	chrome, err := browser.Start(*chromePath)
	if err != nil {
		return err
	}
	defer chrome.Close()

	alt := ""
	for _, th := range themes {
		address := url.URL{Scheme: "file", Path: path, RawQuery: url.Values{"scene": {*scene}, "theme": {th}}.Encode()}
		tab, err := chrome.Open(ctx, address.String(), browser.Size{Width: 1280, Height: 720, Scale: *scale})
		if err != nil {
			return err
		}
		steps := []int{*step}
		if *all {
			var n int
			if err := tab.Eval(ctx, "window.steps", &n); err != nil {
				return err
			}
			steps = nil
			for i := range n {
				steps = append(steps, i+1)
			}
		}
		for _, n := range steps {
			ask, _ := json.Marshal(map[string]any{"step": n, "at": *at, "tall": *tall, "caption": *caption})
			var s still
			if err := tab.Eval(ctx, fmt.Sprintf("window.still(%s)", ask), &s); err != nil {
				return err
			}
			alt = s.Alt
			name := imageName(*scene, n, *at, *tall, th)
			for _, kind := range formats {
				var data []byte
				if kind == "svg" {
					var text string
					if err := tab.Eval(ctx, "window.svgFile()", &text); err != nil {
						return err
					}
					data = []byte(text)
				} else if data, err = tab.Picture(ctx, browser.Size{Width: s.Width, Height: s.Height, Scale: *scale}); err != nil {
					return err
				}
				dest := filepath.Join(*out, name+"."+kind)
				if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
					return err
				}
				if err := os.WriteFile(dest, data, 0o644); err != nil {
					return err
				}
				fmt.Printf("%s  %.0f KB\n", dest, float64(len(data))/1000)
			}
		}
	}
	fmt.Println("alt:", alt)
	return nil
}

func choose(what, got string, a, b string) ([]string, error) {
	switch got {
	case "both":
		return []string{a, b}, nil
	case a, b:
		return []string{got}, nil
	}
	return nil, fmt.Errorf("%s must be %s, %s or both, not %q", what, a, b, got)
}

func imageName(scene string, step int, at float64, tall bool, theme string) string {
	name := []string{scene}
	if at >= 0 {
		name = append(name, strings.ReplaceAll(fmt.Sprintf("%gs", at), ".", "_"))
	} else if step > 0 {
		name = append(name, fmt.Sprint(step))
	}
	if tall {
		name = append(name, "tall")
	}
	return strings.Join(append(name, theme), "-")
}
