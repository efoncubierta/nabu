package cli

import (
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"

	"github.com/efoncubierta/nabu/internal/local"
)

//go:embed start
var first embed.FS

// start makes a folder with a small talk that is ready to be a video.
func (c *command) start(args []string) (int, error) {
	style := ""
	rest, err := c.flags("new", args, 1, "<folder>", func(f *flag.FlagSet) {
		f.StringVar(&style, "style", "clean,everyday", "what it is drawn in; nabu styles lists what there is")
	})
	if err != nil {
		return 0, err
	}
	folder := rest[0]
	if in, err := os.ReadDir(folder); err == nil && len(in) > 0 {
		return 0, usage{fmt.Errorf("there is something in %s already: choose another name", folder)}
	} else if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return 0, usage{err}
	}
	about, err := json.MarshalIndent(map[string]string{"title": "My talk", "pack": style, "lang": "en"}, "", "  ")
	if err != nil {
		return 0, err
	}
	files, err := fs.Sub(first, "start")
	if err != nil {
		return 0, err
	}
	if err := os.CopyFS(folder, files); err != nil {
		return 0, err
	}
	if err := os.WriteFile(filepath.Join(folder, "project.json"), append(about, '\n'), 0o644); err != nil {
		return 0, err
	}
	fmt.Fprintf(c.out, `%s is a talk of four slides. Its words are in talk.json.

  cd %s
  nabu make video talk.json      a video, with its notes as the clock
  nabu make slides talk.json     slides to show, in one file
  nabu render talk.json -all     every slide on one picture
`, folder, folder)
	if ask, err := local.Connect(c.ctx); err == nil {
		if h, err := ask.Health(c.ctx); err == nil && len(h.Missing) > 0 {
			fmt.Fprintln(c.out, "\nBefore that:")
			for _, m := range h.Missing {
				fmt.Fprintln(c.out, "  "+m)
			}
		}
	}
	return fine, nil
}
