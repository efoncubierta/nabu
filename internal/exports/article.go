package exports

import (
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"path/filepath"
	"slices"
	"strings"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/article"
	"github.com/efoncubierta/nabu/internal/chrome"
)

// of is the same work with only one of its documents asked for, or some, and the scenes that their decks show.
func (w Work) of(names ...string) Work {
	some := []api.Document{}
	add := func(id string) {
		i := slices.IndexFunc(w.Documents, func(d api.Document) bool { return article.Named(id, d.ID) })
		if i >= 0 && !slices.ContainsFunc(some, func(d api.Document) bool { return d.ID == w.Documents[i].ID }) {
			some = append(some, w.Documents[i])
		}
	}
	for _, id := range names {
		add(id)
	}
	for _, d := range slices.Clone(some) {
		var deck struct{ Slides []struct{ Scene string } }
		if d.Kind != "deck" || json.Unmarshal(d.Content, &deck) != nil {
			continue
		}
		for _, s := range deck.Slides {
			if s.Scene != "" {
				add(s.Scene)
			}
		}
	}
	w.Documents = some
	return w
}

// card is the first slide of a deck, 1200 by 630, for where an address is shared.
func (x *Exports) card(ctx context.Context, j *job, w Work) error {
	if err := x.check(ctx, w); err != nil {
		return err
	}
	var shown struct{ Width, Height int }
	return x.Engine.Ask(ctx, w.Look, "card", &shown, func(ctx context.Context, tab *chrome.Tab) error {
		b, err := tab.Picture(ctx, chrome.Size{Width: shown.Width, Height: shown.Height, Scale: 1200. / 1280})
		return errors.Join(err, j.write(filepath.Base(w.Documents[0].ID)+"-card.png", b))
	}, w.Documents[0].Content, w.Theme, w.scenes())
}

// article is a page to read, with its drawings in their place. It is a material with another page around it.
func (x *Exports) article(ctx context.Context, j *job, w Work) error {
	a, err := article.Read(w.Article)
	if err != nil {
		return &api.Error{Code: "bad-article", Message: err.Error()}
	}
	mine := w.of(a.Drawings()...)
	if err := x.material(ctx, j, mine); err != nil {
		return err
	}
	var about Material
	if b, err := j.read("material.json"); err != nil || json.Unmarshal(b, &about) != nil {
		return errors.Join(errors.New("the material of the article is not there"), err)
	}
	draw := func(r article.Ref) (string, error) {
		i := slices.IndexFunc(mine.Documents, func(d api.Document) bool { return article.Named(r.File, d.ID) })
		id, out := mine.Documents[i].ID, strings.Builder{}
		s, scene := about.Scenes[id]
		if r.Step > 0 && (!scene || r.Step > s.Steps) {
			return "", &api.Error{Code: "bad-article", Message: fmt.Sprintf("the article begins %s at step %d, and there is no such step", r.File, r.Step)}
		}
		err := drawingPage.Execute(&out, map[string]any{"ID": id, "Scene": scene, "Picture": s.Picture, "Alt": s.Alt, "Step": r.Step, "Title": about.Decks[id].Title})
		return out.String(), err
	}
	body, err := a.HTML(draw)
	var known *api.Error
	if err != nil && !errors.As(err, &known) {
		err = &api.Error{Code: "bad-article", Message: err.Error()}
	}
	if err != nil {
		return err
	}
	var cover *struct{ Wide, Tall template.HTML }
	card := ""
	if a.Talk != "" {
		talk := w.of(a.Talk).Documents[0]
		if err := x.Engine.Ask(ctx, w.Look, "cover", &cover, nil, talk.Content); err != nil {
			return err
		}
		if w.Kind == "all" && a.Address != "" {
			card = strings.TrimSuffix(a.Address, "/") + "/" + filepath.Base(talk.ID) + "-card.png"
		}
	}
	// The page brings what the player reads, and the player, so that it also opens with a double click.
	files := map[string]string{"material.json": "", about.Style.Sheet: "", about.Style.Script: ""}
	for _, s := range about.Scenes {
		files[s.File] = ""
	}
	for _, d := range about.Decks {
		files[d.File] = ""
	}
	for name := range files {
		b, err := j.read(name)
		if err != nil {
			return err
		}
		files[name] = string(b)
	}
	inside, err := json.Marshal(files) // it writes < as \u003c, so nothing in it can end the script
	player, wrong := j.read("player.js")
	if err = errors.Join(err, wrong); err != nil {
		return err
	}
	var page bytes.Buffer
	err = template.Must(template.New("").Parse(articlePage)).Execute(&page, map[string]any{
		"Lang": cmp.Or(about.Lang, "en"), "Title": article.Plain(a.Title), "Summary": article.Plain(a.Summary), "Style": about.Style, "Cover": cover, "Body": template.HTML(body), "Address": a.Address, "Card": card,
		"Files": template.JS(inside), "Player": template.JS(strings.ReplaceAll(string(player), "</script", `<\/script`)),
	})
	return errors.Join(err, j.write("index.html", page.Bytes()))
}

var drawingPage = template.Must(template.New("").Parse(`{{if .Scene}}<nabu-scene src="." controls="few" scene="{{.ID}}"{{if .Step}} step="{{.Step}}"{{end}}><picture><source srcset="{{.Picture.Dark}}" media="(prefers-color-scheme: dark)"><img src="{{.Picture.Light}}" alt="{{.Alt}}" loading="lazy"></picture></nabu-scene>{{else}}<nabu-slides src="." deck="{{.ID}}">{{.Title}}</nabu-slides>{{end}}`))

// set is an idea in every form: the article, and the slides, the card and the videos of its talk.
func (x *Exports) set(ctx context.Context, j *job, w Work) error {
	a, err := article.Read(w.Article)
	if err != nil {
		return &api.Error{Code: "bad-article", Message: err.Error()}
	}
	if err := x.check(ctx, w); err != nil { // all of it first: a video takes minutes
		return err
	}
	talk, tall := w.of(a.Talk), w.of(a.Talk)
	tall.Tall, tall.Suffix = true, "-tall"
	if filepath.Base(talk.Documents[0].ID) == "index" {
		return &api.Error{Code: "bad-option", Message: "the article is index.html, so its talk needs another id than index"}
	}
	before := 0
	for _, one := range []struct {
		do func(context.Context, *job, Work) error
		w  Work
	}{{x.article, w}, {x.slides, talk}, {x.card, talk}, {x.video, talk}, {x.video, tall}} {
		part := &job{Export: j.Export, folder: j.folder, of: j, before: before}
		part.Done, part.All, part.Silent = 0, 0, nil
		if err := one.do(ctx, part, one.w); err != nil {
			return err
		}
		before += part.Done
	}
	return nil
}
