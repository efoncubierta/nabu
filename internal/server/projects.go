package server

import (
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
)

// onDisk is an answer that is a file.
type onDisk string

var (
	projectName  = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)
	documentName = regexp.MustCompile(`^[a-z0-9][a-z0-9-]*(/[a-z0-9][a-z0-9-]*)*$`)
)

func bad(code, format string, args ...any) error {
	return &api.Error{Status: 400, Code: code, Message: fmt.Sprintf(format, args...)}
}

func (s *Server) project(r *http.Request) (any, error) {
	p, err := s.store.Project(r.Context(), r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	p.Documents, err = s.store.Documents(r.Context(), p.ID)
	return p, err
}

func (s *Server) putProject(r *http.Request) (any, error) {
	id := r.PathValue("project")
	if !projectName.MatchString(id) {
		return nil, bad("bad-name", "a project's name has small letters, numbers and dashes, such as little-science")
	}
	var q api.ProjectRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	p, err := s.store.Project(r.Context(), id)
	var known *api.Error
	if err != nil && !(errors.As(err, &known) && known.Status == 404) {
		return nil, err
	}
	p.ID, p.Title, p.Style, p.Lang = id, cmp.Or(q.Title, p.Title, id), cmp.Or(q.Style, p.Style), cmp.Or(q.Lang, p.Lang, "en")
	if len(q.Words) > 0 {
		var words map[string]string
		if json.Unmarshal(q.Words, &words) != nil {
			return nil, bad("bad-option", "words is an object of texts")
		}
		p.Words = q.Words
	}
	if !regexp.MustCompile(`^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$`).MatchString(p.Lang) {
		return nil, bad("bad-option", "lang is a language code, such as en or es")
	}
	// A style must be there, and this is also what says which ones there are. Of a kit, the project keeps the revision:
	// a change in the kit must not change a scene that somebody finished.
	if was := p.Style; q.Style != "" || was == "" {
		if p.Style, err = s.adopt(r.Context(), p.Style); err != nil {
			return nil, err
		}
		var it struct{ Problems []api.Problem }
		if err := s.engine.Ask(r.Context(), lookOf(p), "describe", &it, nil); err != nil {
			return nil, err
		}
		if len(it.Problems) > 0 {
			return nil, &api.Error{Status: 422, Code: "does-not-fit", Message: it.Problems[0].Message, Problems: it.Problems}
		}
	}
	if p, err = s.store.PutProject(r.Context(), p); err != nil || q.Style == "" && q.Lang == "" {
		return p, err
	}
	p.Breaks, err = s.broken(r.Context(), p)
	return p, err
}

// lookOf is what a project is drawn with.
func lookOf(p api.Project) engine.Look { return engine.Look{Style: p.Style, Lang: p.Lang} }

// broken checks everything in a project.
func (s *Server) broken(ctx context.Context, p api.Project) (out []api.Broken, err error) {
	all, err := s.store.Documents(ctx, p.ID)
	if err != nil {
		return nil, err
	}
	for _, d := range all {
		if d, err = s.store.Document(ctx, p.ID, d.ID, 0); err != nil {
			return nil, err
		}
		scenes, err := s.scenes(ctx, p.ID, d.Content)
		if err != nil {
			return nil, err
		}
		a, err := s.look(ctx, lookOf(p), d.Content, scenes, false)
		if err != nil {
			return nil, err
		}
		if len(a.Problems) > 0 {
			out = append(out, api.Broken{ID: d.ID, Problems: a.Problems})
		}
	}
	return out, nil
}

func (s *Server) removeProject(r *http.Request) (any, error) {
	id := r.PathValue("project")
	return map[string]string{"removed": id}, s.store.RemoveProject(r.Context(), id)
}

func number(r *http.Request, name string) (int, error) {
	q := r.URL.Query().Get(name)
	if q == "" {
		return 0, nil
	}
	n, err := strconv.Atoi(q)
	if err != nil || n < 0 {
		return 0, bad("bad-option", "%s is a number", name)
	}
	return n, nil
}

func (s *Server) document(r *http.Request) (any, error) {
	project, id := r.PathValue("project"), r.PathValue("id")
	if r.URL.Query().Get("revisions") == "true" {
		return s.store.Revisions(r.Context(), project, id)
	}
	n, err := number(r, "revision")
	if err != nil {
		return nil, err
	}
	return s.store.Document(r.Context(), project, id, n)
}

// scenes gets the scenes that a deck needs. One that is missing is for the checker to tell.
func (s *Server) scenes(ctx context.Context, project string, content json.RawMessage) (map[string]json.RawMessage, error) {
	out := map[string]json.RawMessage{}
	for _, id := range exports.Uses(content) {
		d, err := s.store.Document(ctx, project, id, 0)
		var known *api.Error
		if errors.As(err, &known) && known.Status == 404 {
			continue
		}
		if err != nil {
			return nil, err
		}
		if exports.Drawn(d) {
			out[id] = d.Content
		}
	}
	return out, nil
}

// save keeps a document that can be drawn, also with things to put right. One that can't be drawn is refused.
func (s *Server) save(r *http.Request) (any, error) {
	ctx, id := r.Context(), r.PathValue("id")
	if !documentName.MatchString(id) || len(id) > 200 {
		return nil, bad("bad-name", "a document's name has small letters, numbers and dashes, and can have folders, such as water/the-water-cycle")
	}
	var q api.SaveRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	if (len(q.Content) > 0) == (len(q.Patch) > 0) {
		return nil, bad("no-content", "send the whole content, or a patch")
	}
	p, err := s.store.Project(ctx, r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	if len(q.Patch) > 0 {
		if q.Base == 0 {
			return nil, bad("no-base", "a patch needs base, the revision it was made for")
		}
		was, err := s.store.Document(ctx, p.ID, id, q.Base)
		if err != nil {
			return nil, err
		}
		if q.Content, err = patched(was.Content, q.Patch, q.Base); err != nil {
			return nil, err
		}
	}
	d := api.Document{ID: id, Kind: "scene"}
	var about struct {
		ID, Title, Alt string
		Items, Slides  json.RawMessage
	}
	if err := json.Unmarshal(q.Content, &about); err != nil {
		return nil, bad("not-json", "the content is not a scene, a board or a deck: %s", err)
	}
	if about.ID != id {
		return nil, bad("wrong-id", "the content has the id %q, and it is being saved as %s", about.ID, id)
	}
	d.About = about.Alt
	if about.Slides != nil {
		d.Kind, d.About = "deck", about.Title
	} else if about.Items != nil {
		d.Kind = "board"
	}
	if utf8.RuneCountInString(d.About) > 160 {
		d.About = string([]rune(d.About)[:159]) + "…"
	}
	var small bytes.Buffer
	if err := json.Compact(&small, q.Content); err != nil {
		return nil, err
	}
	d.Content = small.Bytes()
	scenes, err := s.scenes(ctx, p.ID, d.Content)
	if err != nil {
		return nil, err
	}
	// Parts without a place get one here, once, so a later version of Nabu can't move them.
	var done struct {
		Doc    json.RawMessage
		Placed []string
	}
	if err := s.engine.Ask(ctx, lookOf(p), "finish", &done, nil, d.Content); err != nil {
		return nil, err
	}
	d.Content = done.Doc
	a, err := s.look(ctx, lookOf(p), d.Content, scenes, false)
	if err != nil {
		return nil, err
	}
	a.Placed = done.Placed
	if err := undrawable(a.Problems); err != nil {
		return nil, err
	}
	d.Problems = len(a.Problems)
	n, err := s.store.Save(ctx, p.ID, d, q.Base)
	if err != nil {
		return nil, err
	}
	out := api.SaveResponse{ID: id, Kind: d.Kind, Revision: n, CheckResponse: a}
	if !exports.Drawn(d) {
		return out, nil
	}
	decks, err := s.users(ctx, p.ID, id)
	if err != nil {
		return nil, err
	}
	for _, deck := range decks {
		scenes, err := s.scenes(ctx, p.ID, deck.Content)
		if err != nil {
			return nil, err
		}
		b, err := s.look(ctx, lookOf(p), deck.Content, scenes, false)
		if err != nil {
			return nil, err
		}
		if len(b.Problems) > 0 {
			out.Breaks = append(out.Breaks, api.Broken{ID: deck.ID, Problems: b.Problems})
		}
	}
	return out, nil
}

// users gives the documents of a project that need a scene.
func (s *Server) users(ctx context.Context, project, scene string) ([]api.Document, error) {
	all, err := s.store.Documents(ctx, project)
	if err != nil {
		return nil, err
	}
	var out []api.Document
	for _, d := range all {
		if exports.Drawn(d) {
			continue
		}
		if d, err = s.store.Document(ctx, project, d.ID, 0); err != nil {
			return nil, err
		}
		if slices.Contains(exports.Uses(d.Content), scene) {
			out = append(out, d)
		}
	}
	return out, nil
}

func (s *Server) remove(r *http.Request) (any, error) {
	project, id := r.PathValue("project"), r.PathValue("id")
	base, err := number(r, "base")
	if err != nil {
		return nil, err
	}
	d, err := s.store.Document(r.Context(), project, id, 0)
	if err != nil {
		return nil, err
	}
	decks, err := s.users(r.Context(), project, id)
	if err != nil {
		return nil, err
	}
	if len(decks) > 0 {
		var by []string
		for _, x := range decks {
			by = append(by, x.ID)
		}
		return nil, &api.Error{Status: 409, Code: "in-use", Message: id + " is used in " + strings.Join(by, ", ") + ". Take it out of there first"}
	}
	d.Content, d.Problems = nil, 0
	n, err := s.store.Save(r.Context(), project, d, base)
	return api.Revision{Revision: n, Removed: true}, err
}

func (s *Server) export(r *http.Request) (any, error) {
	ctx := r.Context()
	q := api.ExportRequest{Theme: "light", FPS: 30, Size: 1080}
	if err := read(r, &q); err != nil {
		return nil, err
	}
	switch {
	case !slices.Contains([]string{"material", "slides", "video"}, q.Kind):
		return nil, bad("bad-option", "kind is material, slides or video")
	case q.Kind != "material" && len(q.Documents) != 1:
		return nil, bad("bad-option", "%s needs one document", q.Kind)
	case q.Theme != "light" && q.Theme != "dark":
		return nil, bad("bad-option", "theme is light or dark")
	case q.FPS < 1 || q.FPS > 60 || q.Size < 360 || q.Size > 2160 || q.Size%36 != 0:
		return nil, bad("bad-option", "fps is 1 to 60, and size is 360 to 2160 in steps of 36, such as 720, 1080 or 2160")
	case q.From < 0 || q.To < 0:
		return nil, bad("bad-option", "from and to are seconds")
	}
	p, err := s.store.Project(ctx, r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	if len(q.Documents) == 0 {
		all, err := s.store.Documents(ctx, p.ID)
		if err != nil {
			return nil, err
		}
		if len(all) == 0 {
			return nil, bad("empty", "%s has nothing in it yet", p.ID)
		}
		for _, d := range all {
			q.Documents = append(q.Documents, d.ID)
		}
	}
	w, seen := exports.Work{ExportRequest: q, Project: p}, map[string]bool{}
	var add func(id string) error
	add = func(id string) error {
		if seen[id] {
			return nil
		}
		seen[id] = true
		d, err := s.store.Document(ctx, p.ID, id, 0)
		if err != nil {
			return err
		}
		w.Documents = append(w.Documents, d)
		if !exports.Drawn(d) {
			for _, u := range exports.Uses(d.Content) {
				if err := add(u); err != nil {
					return err
				}
			}
		}
		return nil
	}
	for _, id := range q.Documents {
		if err := add(id); err != nil {
			return nil, err
		}
	}
	if d := w.Documents[0]; q.Kind == "slides" && d.Kind != "deck" || q.Kind == "video" && !exports.Drawn(d) {
		return nil, bad("bad-option", "slides are made from a deck, and a video from a scene or board. The kind of %s is %s", d.ID, d.Kind)
	}
	return s.exports.Start(w)
}

func (s *Server) file(r *http.Request) (any, error) {
	path, err := s.exports.File(r.PathValue("export"), r.PathValue("path"))
	return onDisk(path), err
}
