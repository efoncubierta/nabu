package cli

import (
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/article"
)

// scenesBeside reads the scenes that a deck shows and that nobody gave, from the files around it: beside it or in a folder
// called scenes, there or one folder up, as projects have them. What is not found is for the check to tell.
func (c *command) scenesBeside(path string, deck json.RawMessage, given ...json.RawMessage) (out []json.RawMessage, err error) {
	var d struct{ Slides []struct{ Scene string } }
	if path == "-" || json.Unmarshal(deck, &d) != nil {
		return nil, nil
	}
	seen := map[string]bool{"": true}
	for _, g := range given {
		seen[idOf(g)] = true
	}
	folder := filepath.Dir(path)
	for _, s := range d.Slides {
		if seen[s.Scene] || !filepath.IsLocal(filepath.FromSlash(s.Scene)) {
			continue
		}
		seen[s.Scene] = true
		for _, in := range []string{folder, filepath.Join(folder, "scenes"), filepath.Join(folder, "..", "scenes"), filepath.Join(folder, "..")} {
			file := filepath.Join(in, filepath.FromSlash(s.Scene)+".json")
			if _, err := os.Stat(file); err != nil {
				continue
			}
			b, err := c.file(file)
			if err != nil {
				return nil, err
			}
			if idOf(b) == s.Scene {
				out = append(out, b)
				break
			}
		}
	}
	return out, nil
}

// article reads a text, and says which files it shows. They are beside it, as it names them.
func (c *command) article(path string, q *api.FilesRequest) (files []string, err error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, usage{err}
	}
	a, err := article.Read(string(b))
	if err != nil {
		return nil, usage{fmt.Errorf("%s: %w", path, err)}
	}
	q.Article = string(b)
	if q.Style == "" {
		if q.Style, err = styleOf(path); err != nil {
			return nil, err
		}
	}
	for _, name := range append(a.Drawings(), a.Talk) {
		if name == "" {
			continue
		}
		file := filepath.Join(filepath.Dir(path), filepath.FromSlash(name))
		if _, err := os.Stat(file); err != nil && filepath.Ext(file) != ".json" {
			file += ".json"
		}
		if _, err := os.Stat(file); err != nil {
			return nil, usage{fmt.Errorf("%s shows %s, and there is no such file beside it", path, name)}
		}
		if !slices.Contains(files, file) {
			files = append(files, file)
		}
	}
	return files, nil
}

func idOf(b json.RawMessage) string {
	var about struct{ ID string }
	json.Unmarshal(b, &about)
	return about.ID
}

// of which step a file is: 3.mp3, 03.wav or 3-the-sun.ogg
var soundName = regexp.MustCompile(`(?i)^(\d{1,4})\b[^/]*\.(mp3|wav|ogg|oga|opus)$`)

// soundsIn reads the sounds of a folder, each with the number of its step at the beginning of its name.
func soundsIn(folder string) (out []api.Sound, err error) {
	files, err := os.ReadDir(folder)
	if err != nil {
		return nil, err
	}
	for _, f := range files {
		name := soundName.FindStringSubmatch(f.Name())
		if name == nil || f.IsDir() {
			continue
		}
		n, _ := strconv.Atoi(name[1])
		b, err := os.ReadFile(filepath.Join(folder, f.Name()))
		if err != nil {
			return nil, err
		}
		if slices.ContainsFunc(out, func(s api.Sound) bool { return s.Step == n }) {
			return nil, fmt.Errorf("%s has two sounds for step %d", folder, n)
		}
		out = append(out, api.Sound{Step: n, Data: b})
	}
	if len(out) == 0 {
		return nil, errors.New(folder + " has no sounds called by the number of their step, such as 1.mp3 and 2.mp3")
	}
	slices.SortFunc(out, func(a, b api.Sound) int { return cmp.Compare(a.Step, b.Step) })
	return out, nil
}
