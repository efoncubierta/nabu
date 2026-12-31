package exports

import (
	"bytes"
	"cmp"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"io/fs"
	"math"
	"os"
	"path/filepath"
	"strings"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/needs"
	"github.com/efoncubierta/nabu/internal/video"
)

// Format is the version of a material. The player in packages/player says which one it reads.
const Format = 1

//go:embed material.html
var materialPage string

//go:embed slides.html
var slidesPage string

//go:embed article.html
var articlePage string

type Picture struct {
	Light string `json:"light"`
	Dark  string `json:"dark"`
}
type SceneEntry struct {
	File    string  `json:"file"`
	Kind    string  `json:"kind"` // scene or board, so that a page only loads what it needs
	Alt     string  `json:"alt"`
	Steps   int     `json:"steps"`
	Picture Picture `json:"picture"`
}
type DeckEntry struct {
	File   string `json:"file"`
	Title  string `json:"title"`
	Slides int    `json:"slides"`
}
type StyleEntry struct {
	Name   string `json:"name"`
	Title  string `json:"title"`
	Script string `json:"script"`
	Sheet  string `json:"sheet"`
	Fonts  string `json:"fonts,omitempty"`
}
type Material struct {
	Format int                   `json:"format"`
	Name   string                `json:"name"`
	Title  string                `json:"title"`
	Lang   string                `json:"lang"`
	Words  json.RawMessage       `json:"words,omitempty"`
	Style  StyleEntry            `json:"style"`
	Scenes map[string]SceneEntry `json:"scenes"`
	Decks  map[string]DeckEntry  `json:"decks"`
}

// Drawn says if a document is a picture that others can use.
func Drawn(d api.Document) bool { return d.Kind == "scene" || d.Kind == "board" }

func (w Work) scenes() map[string]json.RawMessage {
	all := map[string]json.RawMessage{}
	for _, d := range w.Documents {
		if Drawn(d) {
			all[d.ID] = d.Content
		}
	}
	return all
}

// check refuses work with problems, unless that is what was asked for.
func (x *Exports) check(ctx context.Context, w Work) error {
	for _, d := range w.Documents {
		var problems []api.Problem
		var err error
		switch {
		case !w.Anyway:
			problems, err = x.Check(ctx, w, d)
		case Drawn(d) || d.Kind == "deck":
			err = x.Engine.Ask(ctx, w.Look, "blocked", &problems, nil, d.Content, w.scenes())
		}
		if err != nil {
			return err
		}
		if len(problems) > 0 {
			return &api.Error{Code: "has-problems", Message: fmt.Sprintf("%s has %d to put right first", d.ID, len(problems)), Problems: problems}
		}
	}
	return nil
}

// extended has an extension make the files. If it wants a material, it gets one of what Nabu can show.
func (x *Exports) extended(ctx context.Context, j *job, w Work) error {
	if err := x.check(ctx, w); err != nil {
		return err
	}
	var made []extend.File
	if w.With {
		mine := &job{Export: j.Export, folder: filepath.Join(j.folder, "material")}
		defer os.RemoveAll(mine.folder)
		only := w
		only.Documents, only.Anyway = nil, true // they were checked above
		for _, d := range w.Documents {
			if Drawn(d) || d.Kind == "deck" {
				only.Documents = append(only.Documents, d)
			}
		}
		if err := x.material(ctx, mine, only); err != nil {
			return err
		}
		root := os.DirFS(filepath.Join(mine.folder, "files"))
		err := fs.WalkDir(root, ".", func(p string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return err
			}
			b, err := fs.ReadFile(root, p)
			made = append(made, extend.File{Path: p, Data: b})
			return err
		})
		if err != nil {
			return err
		}
	}
	files, err := w.Make(ctx, made)
	if err != nil {
		return err
	}
	for _, f := range files {
		if !fs.ValidPath(f.Path) || f.Path == "." || strings.Contains(f.Path, "\\") {
			return &api.Error{Code: "extension-failed", Message: fmt.Sprintf("the extension gave a file a strange name: %q", f.Path)}
		}
		if err := j.write(f.Path, f.Data); err != nil {
			return err
		}
	}
	return nil
}

// Quiet takes the speaker's notes out of a deck. They are for one person, and a material is for everybody.
func Quiet(content json.RawMessage) (json.RawMessage, error) {
	var d map[string]json.RawMessage
	var slides []map[string]json.RawMessage
	if err := errors.Join(json.Unmarshal(content, &d)); err != nil {
		return nil, err
	}
	if err := json.Unmarshal(d["slides"], &slides); err != nil {
		return nil, err
	}
	for _, s := range slides {
		delete(s, "notes")
	}
	var err error
	if d["slides"], err = json.Marshal(slides); err != nil {
		return nil, err
	}
	return json.Marshal(d)
}

func (x *Exports) material(ctx context.Context, j *job, w Work) error {
	if err := x.check(ctx, w); err != nil {
		return err
	}
	style, m := w.Look.Style, Material{Format: Format, Name: cmp.Or(w.Project.ID, "material"), Title: w.Project.Title, Lang: w.Project.Lang, Words: w.Project.Words, Scenes: map[string]SceneEntry{}, Decks: map[string]DeckEntry{}}
	x.change(j, func(e *api.Export) { e.All = 2 * len(w.scenes()) })
	for _, d := range w.Documents {
		content := d.Content
		if d.Kind == "deck" {
			if !w.Notes {
				var err error
				if content, err = Quiet(content); err != nil {
					return err
				}
			}
			var about struct {
				Title  string
				Slides []any
			}
			json.Unmarshal(content, &about)
			m.Decks[d.ID] = DeckEntry{File: "decks/" + d.ID + ".json", Title: about.Title, Slides: len(about.Slides)}
			if err := j.write("decks/"+d.ID+".json", content); err != nil {
				return err
			}
			continue
		}
		var about struct {
			Alt   string
			Steps []any
		}
		if err := x.Engine.Ask(ctx, w.Look, "outline", &about, nil, content); err != nil {
			return err
		}
		e := SceneEntry{File: "scenes/" + d.ID + ".json", Kind: d.Kind, Alt: about.Alt, Steps: len(about.Steps), Picture: Picture{"pictures/" + d.ID + ".light.png", "pictures/" + d.ID + ".dark.png"}}
		for theme, to := range map[string]string{"light": e.Picture.Light, "dark": e.Picture.Dark} {
			var shown struct{ Width, Height int }
			err := x.Engine.Ask(ctx, w.Look, "show", &shown, func(ctx context.Context, tab *chrome.Tab) error {
				b, err := tab.Picture(ctx, chrome.Size{Width: shown.Width, Height: shown.Height, Scale: 1.5})
				if err != nil {
					return err
				}
				return j.write(to, b)
			}, content, map[string]any{"theme": theme})
			if err != nil {
				return err
			}
			x.change(j, func(e *api.Export) { e.Done++ })
		}
		m.Scenes[d.ID] = e
		if err := j.write(e.File, content); err != nil {
			return err
		}
	}
	var look struct{ Title string }
	var css string
	if err := errors.Join(x.Engine.Ask(ctx, w.Look, "describe", &look, nil), x.Engine.Ask(ctx, w.Look, "css", &css, nil)); err != nil {
		return err
	}
	script, fonts, err := x.Engine.Script(ctx, w.Look)
	if err != nil {
		return err
	}
	player, err := x.Engine.Player()
	if err != nil {
		return err
	}
	m.Style = StyleEntry{Name: style, Title: look.Title, Script: "style/style.js", Sheet: "style/style.css"}
	for name, b := range fonts {
		m.Style.Fonts = "style/fonts/fonts.css"
		if err := j.write("style/fonts/"+name, b); err != nil {
			return err
		}
	}
	about, err := json.MarshalIndent(m, "", "  ")
	if err != nil {
		return err
	}
	var page bytes.Buffer
	if err := template.Must(template.New("").Parse(materialPage)).Execute(&page, m); err != nil {
		return err
	}
	return errors.Join(j.write("style/style.js", []byte(script)), j.write("style/style.css", []byte(css)), j.write("player.js", []byte(player)), j.write("material.json", about), j.write("index.html", page.Bytes()))
}

// slides is a deck in one file, which can be sent to somebody and opened without a network.
func (x *Exports) slides(ctx context.Context, j *job, w Work) error {
	if err := x.check(ctx, w); err != nil {
		return err
	}
	var deck api.Document
	for _, d := range w.Documents {
		if d.Kind == "deck" {
			deck = d
		}
	}
	content, err := deck.Content, error(nil)
	if !w.Notes {
		if content, err = Quiet(content); err != nil {
			return err
		}
	}
	words := w.Project.Words
	if len(words) == 0 {
		words = json.RawMessage("{}")
	}
	script, faces, namespace, err := x.Engine.Talk(ctx, w.Look, w.scenes(), words, map[string]json.RawMessage{deck.ID: content})
	if err != nil {
		return err
	}
	var css string
	if err := x.Engine.Ask(ctx, w.Look, "css", &css, nil); err != nil {
		return err
	}
	parts := map[string]string{}
	for _, name := range []string{"packages/engine/src/player.css", "packages/engine/src/slides.css", "apps/site/src/talk.css", "apps/site/src/talk.js"} {
		b, err := fs.ReadFile(x.Source, name)
		if err != nil {
			return err
		}
		parts[name] = string(b)
	}
	var page bytes.Buffer
	err = template.Must(template.New("").Parse(slidesPage)).Execute(&page, map[string]any{
		"Lang": w.Project.Lang, "Namespace": namespace, "Deck": deck.ID, "Title": deck.About, "Notes": w.Notes,
		"Style":  template.CSS(faces + css + parts["packages/engine/src/player.css"] + parts["packages/engine/src/slides.css"] + parts["apps/site/src/talk.css"]),
		"Script": template.JS(script), "Run": template.JS(parts["apps/site/src/talk.js"]),
	})
	if err != nil {
		return err
	}
	return j.write(filepath.Base(deck.ID)+".html", page.Bytes())
}

// longestVideo is in seconds. A longer one would not be finished in the time that an export has.
const longestVideo = 1800

func (x *Exports) video(ctx context.Context, j *job, w Work) error {
	if err := x.check(ctx, w); err != nil {
		return err
	}
	d := w.Documents[0]
	tabs, err := x.Engine.Tabs(ctx, w.Look, x.Tabs)
	if err != nil {
		return err
	}
	voice, err := listen(ctx, w.Sounds)
	if err != nil {
		return err
	}
	deck := d.Kind == "deck"
	if w.Subtitles != "" && !deck {
		return &api.Error{Code: "bad-option", Message: "subtitles are made of the notes of a deck. A video of a scene has its words in the picture already"}
	}
	how := filming{Said: voice.lasts(), Tall: w.Tall, Written: w.Subtitles == "picture"}
	if len(w.Steps) == 2 {
		how.From, how.To = w.Steps[0], w.Steps[1]
	}
	// Scenes are drawn for a page whose short side is 720.
	scale := float64(w.Size) / 720
	size, painters, length := chrome.Size{Width: 1280, Height: 720, Scale: scale}, []video.Painter{}, filmed{}
	if w.Tall {
		size.Width, size.Height = 720, 1280
	}
	for _, t := range tabs {
		defer t.Stop()
		js, err := engine.Call("film", d.Content, w.Theme, how, w.scenes())
		if err != nil {
			return err
		}
		if err := errors.Join(t.Resize(ctx, size), t.Eval(ctx, js, &length)); err != nil {
			return err
		}
		if length.Wrong != "" {
			return &api.Error{Code: "bad-option", Message: length.Wrong}
		}
		painters = append(painters, t)
	}
	from, to := length.From+w.From, length.To
	if w.To > 0 {
		to = min(length.From+w.To, to)
	}
	if to-from > longestVideo {
		return &api.Error{Code: "bad-option", Message: fmt.Sprintf("it lasts %.0f minutes, and %d are the most: make it in parts, with steps", math.Ceil((to-from)/60), longestVideo/60)}
	}
	if w.Subtitles != "" {
		if len(length.Subtitles) == 0 {
			return &api.Error{Code: "bad-option", Message: "the deck has no notes, and its subtitles are made of them"}
		}
		if err := j.write(filepath.Base(d.ID)+w.Suffix+".vtt", subtitles(length.Subtitles, from, to)); err != nil {
			return err
		}
	}
	times, err := video.Times(from, to, w.FPS)
	if err != nil {
		return &api.Error{Code: "bad-option", Message: err.Error()}
	}
	track := ""
	if len(voice) > 0 {
		track = filepath.Join(j.folder, "voice.wav")
		if err := voice.write(track, length, float64(len(times))/float64(w.FPS)); err != nil {
			return err
		}
	}
	x.change(j, func(e *api.Export) { e.All, e.Silent = len(times), voice.silent(length) })
	_, err = video.Write(ctx, times, painters, video.Options{Out: filepath.Join(j.folder, "files", filepath.Base(d.ID)+w.Suffix+".mp4"), Width: int(float64(size.Width)*scale + .5), Height: int(float64(size.Height)*scale + .5), FPS: w.FPS, CRF: 18, Sound: track, Still: length.Still,
		Done: func(n, _ int) { x.change(j, func(e *api.Export) { e.Done = n }) }})
	if errors.Is(err, video.ErrNoEncoder) {
		return &api.Error{Code: "no-ffmpeg", Message: needs.How(needs.FFmpeg)}
	}
	return err
}
