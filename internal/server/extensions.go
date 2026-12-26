package server

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
	"github.com/efoncubierta/nabu/internal/extend"
)

// matter is something to check or draw, with what belongs to it.
type matter struct {
	look      engine.Look
	project   api.Project // empty if it is not in one
	id        string
	kind      string
	content   json.RawMessage
	documents map[string]api.Document // that it uses, and that those use
}

// of is what an extension hears about where it is.
func (m matter) of() extend.Project {
	return extend.Project{ID: m.project.ID, Title: m.project.Title, Style: m.look.Style, Lang: m.look.Lang}
}

func (m matter) event(when, on string) extend.Event {
	return extend.Event{When: when, On: on, Project: m.of(), ID: m.id, Kind: m.kind, Content: m.content}
}

// scenes are the pictures among the documents, for the engine.
func (m matter) scenes() map[string]json.RawMessage {
	out := map[string]json.RawMessage{}
	for id, d := range m.documents {
		if exports.Drawn(d) {
			out[id] = d.Content
		}
	}
	return out
}

func doc(d api.Document) extend.Doc {
	return extend.Doc{ID: d.ID, Kind: d.Kind, Revision: d.Revision, Content: d.Content}
}

func docs(all []api.Document) (out []extend.Doc) {
	for _, d := range all {
		out = append(out, doc(d))
	}
	return out
}

// in makes a matter of something in a project. A document that is missing is for the checker to tell.
// What came with the request goes before what is saved.
func (s *Server) in(ctx context.Context, p api.Project, look engine.Look, id string, content json.RawMessage, sent map[string]api.Document) (matter, error) {
	m := matter{look: look, project: p, id: id, kind: s.with.KindOf(content), content: content, documents: map[string]api.Document{}}
	need := s.needs(m.kind, content)
	for id, d := range sent {
		m.documents[id] = d
		need = append(need, s.needs(d.Kind, d.Content)...)
	}
	return m, s.gather(ctx, p.ID, need, m.documents)
}

func (s *Server) needs(kind string, content json.RawMessage) []string {
	k, _ := s.with.Kind(kind)
	return k.Needs(content)
}

func (s *Server) gather(ctx context.Context, project string, ids []string, into map[string]api.Document) error {
	db, err := s.saved(ctx)
	if err != nil {
		return err
	}
	for _, id := range ids {
		if _, there := into[id]; there {
			continue
		}
		d, err := db.Document(ctx, project, id, 0)
		if absent(err) {
			continue
		}
		if err != nil {
			return err
		}
		into[id] = d
		if err := s.gather(ctx, project, s.needs(d.Kind, d.Content), into); err != nil {
			return err
		}
	}
	return nil
}

// brought checks a document of an extension, or says that nobody knows its kind.
func (s *Server) brought(ctx context.Context, m matter) ([]api.Problem, error) {
	k, ok := s.with.Kind(m.kind)
	if !ok {
		return []api.Problem{{Code: "shape", Path: "/kind", Message: fmt.Sprintf("there is no kind of document called %s here. There is: %s", m.kind, strings.Join(s.with.Names(), ", "))}}, nil
	}
	if k.By == nil {
		return []api.Problem{{Code: "shape", Path: "/kind", Message: "only a document of an extension says its kind. Leave it out"}}, nil
	}
	var wrong []api.Problem
	if err := s.engine.Ask(ctx, m.look, "follows", &wrong, nil, json.RawMessage(k.File(".json")), m.content); err != nil || len(wrong) > 0 {
		return wrong, err
	}
	style, err := s.styleFor(ctx, m.look, k.With)
	if err != nil {
		return nil, err
	}
	all := map[string]extend.Doc{}
	for id, d := range m.documents {
		all[id] = doc(d)
	}
	return k.Check(ctx, m.of(), m.id, m.content, all, style)
}

// styleFor is the script of a look, for an extension that has to draw with it.
func (s *Server) styleFor(ctx context.Context, look engine.Look, with []string) (*extend.Style, error) {
	if !slices.Contains(with, "style") {
		return nil, nil
	}
	name, err := s.engine.Pin(look)
	if err != nil {
		return nil, err
	}
	script, _, err := s.engine.Script(ctx, look)
	return &extend.Style{Name: name, Script: script}, err
}

// tell lets the extensions know what happened, without making anybody wait.
func (s *Server) tell(ctx context.Context, e extend.Event) {
	if !s.with.Wants(e) {
		return
	}
	s.busy.Add(1)
	s.telling.Go(func() { defer s.busy.Add(-1); s.with.Tell(context.WithoutCancel(ctx), e) })
}

// before asks the extensions that have a say in something. Only before saving can they change it.
func (s *Server) before(ctx context.Context, e extend.Event) (json.RawMessage, error) {
	content, _, err := s.with.Run(ctx, e)
	return content, err
}

// exporter finds a kind of files, and says which ones there are if it is not one.
func (s *Server) exporter(id string) (extend.Export, error) {
	e, ok := s.with.Export(id)
	if ok {
		return e, nil
	}
	var names []string
	for _, x := range s.with.Exports {
		names = append(names, x.ID)
	}
	return e, bad("bad-option", "there is no export called %q. There is: %s", id, strings.Join(names, ", "))
}

// ways are the exports that a kind of document has.
func (s *Server) ways(kind string) string {
	var names []string
	for _, x := range s.with.Exports {
		if len(x.Of) == 0 || slices.Contains(x.Of, kind) {
			names = append(names, x.ID)
		}
	}
	return strings.Join(names, " or ")
}

// checkWork is look for an export, with the documents as they were when it was asked for.
func (s *Server) checkWork(ctx context.Context, w exports.Work, d api.Document) ([]api.Problem, error) {
	all := map[string]api.Document{}
	for _, x := range w.Documents {
		if x.ID != d.ID {
			all[x.ID] = x
		}
	}
	a, err := s.look(ctx, matter{look: w.Look, project: w.Project, id: d.ID, kind: d.Kind, content: d.Content, documents: all}, false)
	return a.Problems, err
}

// kinds are the names somebody can ask how to write.
func (s *Server) kinds() []string { return append(s.with.Names(), "kit") }
