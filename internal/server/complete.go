package server

import (
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/json"
	"net/http"
	"slices"
	"unicode/utf8"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/article"
	"github.com/efoncubierta/nabu/internal/engine"
)

// lookFor makes a look complete: every kit that its name says is in it. The engine finds the sets of figures. The ones that were sent go before the saved ones.
func (s *Server) lookFor(ctx context.Context, style, lang string, sent []json.RawMessage) (engine.Look, error) {
	look := engine.Look{Style: style, Lang: lang}
	names, err := engine.Names(style)
	if err != nil {
		return look, err
	}
	for _, content := range sent {
		k, err := s.sentKit(ctx, content)
		if err != nil {
			return look, err
		}
		if !slices.Contains(names, engine.Name{ID: k.ID}) {
			return look, bad("bad-option", "the kit %s was sent, and the style does not name it: such as %s,%s", k.ID, k.Base, k.ID)
		}
		if slices.ContainsFunc(look.Kits, func(o api.Kit) bool { return o.ID == k.ID }) {
			return look, bad("bad-option", "the kit %s was sent twice", k.ID)
		}
		look.Kits = append(look.Kits, k)
	}
	for _, name := range names {
		if name.Revision == 0 && (s.engine.IsStyle(name.ID) || s.engine.IsSet(name.ID) || slices.ContainsFunc(look.Kits, func(k api.Kit) bool { return k.ID == name.ID })) {
			continue
		}
		k, err := s.kitFor(ctx, name.ID, name.Revision)
		if err != nil {
			return look, err
		}
		look.Kits = append(look.Kits, k)
	}
	return look, nil
}

func (s *Server) lookOf(ctx context.Context, p api.Project) (engine.Look, error) {
	return s.lookFor(ctx, p.Style, p.Lang, nil)
}

// sentKit reads a kit in a request, by the same rules as one that is saved. The same one comes again and again, so what was fine is remembered.
func (s *Server) sentKit(ctx context.Context, content json.RawMessage) (api.Kit, error) {
	k, _, err := s.readKit(ctx, content)
	if err != nil {
		return k, err
	}
	sum := sha256.Sum256(k.Content)
	s.mu.Lock()
	known := s.fine[sum]
	s.mu.Unlock()
	if known {
		return k, nil
	}
	var it api.CheckResponse
	if err := s.engine.Ask(ctx, engine.Look{Style: k.Base}, "check", &it, nil, k.Content); err != nil {
		return k, err
	}
	if err := undrawable(k.ID, it.Problems); err != nil {
		return k, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.fine) > 1000 {
		clear(s.fine)
	}
	s.fine[sum] = true
	return k, nil
}

// read is for what is to be saved, or was sent in place of something saved. It comes back in the newest format, and with the one it was in if that is older.
func (s *Server) read(ctx context.Context, content json.RawMessage) (d api.Document, from int, err error) {
	if content, from, err = s.engine.Current(ctx, content); err != nil {
		return d, 0, err
	}
	var about struct{ ID, Title, Alt string }
	if err := json.Unmarshal(content, &about); err != nil {
		return d, 0, bad("not-json", "the content is not a scene, a board or a deck: %s", err)
	}
	d = api.Document{ID: about.ID, Kind: s.with.KindOf(content), About: cmp.Or(about.Alt, about.Title), Content: content}
	if utf8.RuneCountInString(d.About) > 160 {
		d.About = string([]rune(d.About)[:159]) + "…"
	}
	return d, from, nil
}

// sent reads documents in a request. They are used as if they were saved, so the same is asked of them: that they can be
// drawn, and that every part has a place.
func (s *Server) sent(ctx context.Context, look engine.Look, contents []json.RawMessage) ([]api.Document, error) {
	all, seen, scenes := []api.Document{}, map[string]bool{}, map[string]json.RawMessage{}
	for _, content := range contents {
		d, _, err := s.read(ctx, content)
		if err != nil {
			return nil, err
		}
		if !documentName.MatchString(d.ID) || len(d.ID) > 200 {
			return nil, bad("bad-name", "every document needs an id, with small letters, numbers and dashes, and %q is not one", d.ID)
		}
		if seen[d.ID] {
			return nil, bad("bad-option", "there are two documents called %s", d.ID)
		}
		seen[d.ID] = true
		all = append(all, d)
	}
	for i, d := range all {
		if k, ok := s.with.Kind(d.Kind); !ok || k.By != nil || says(d.Content) || d.Kind == "deck" { // a deck needs its scenes to say anything, and is checked with them
			continue
		}
		var wrong []api.Problem
		if err := s.engine.Ask(ctx, look, "blocked", &wrong, nil, d.Content, scenes); err != nil {
			return nil, err
		}
		if len(wrong) > 0 {
			return nil, &api.Error{Status: 422, Code: "cannot-draw", Message: d.ID + " can't be drawn until these are fixed", Problems: wrong}
		}
		var done struct{ Doc json.RawMessage }
		if err := s.engine.Ask(ctx, look, "finish", &done, nil, d.Content); err != nil {
			return nil, err
		}
		all[i].Content = done.Doc
	}
	return all, nil
}

func (s *Server) describe(r *http.Request) (any, error) {
	var q api.StyleRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	return s.about(r.Context(), q)
}

// make starts an export of what is in the request, and saves nothing.
func (s *Server) make(r *http.Request) (any, error) {
	ctx, q := r.Context(), api.FilesRequest{ExportRequest: asked}
	if err := read(r, &q); err != nil {
		return nil, err
	}
	if err := able(q.Kind); err != nil {
		return nil, err
	}
	if len(q.Contents) == 0 {
		return nil, bad("no-content", "contents has the documents to make files of, and the ones they use")
	}
	if q.Name != "" && !projectName.MatchString(q.Name) {
		return nil, bad("bad-name", "name has small letters, numbers and dashes")
	}
	if len(q.Words) > 0 && json.Unmarshal(q.Words, &map[string]string{}) != nil {
		return nil, bad("bad-option", "words is an object of texts")
	}
	if a, err := article.Read(q.Article); err == nil && q.Lang == "" { // what is wrong with it is told below
		q.Lang = a.Lang
	}
	look, err := s.lookFor(ctx, q.Style, cmp.Or(q.Lang, "en"), q.Kits)
	if err != nil {
		return nil, err
	}
	all, err := s.sent(ctx, look, q.Contents)
	if err != nil {
		return nil, err
	}
	p := api.Project{ID: q.Name, Title: cmp.Or(q.Title, q.Name, all[0].About), Style: look.Style, Lang: look.Lang, Words: q.Words}
	return s.begin(ctx, q.ExportRequest, p, look, all, func(id string) (api.Document, error) {
		if i := slices.IndexFunc(all, func(d api.Document) bool { return d.ID == id }); i >= 0 {
			return all[i], nil
		}
		return api.Document{}, &api.Error{Status: 404, Code: "not-found", Message: id + " is used, and it is not in contents"}
	})
}
