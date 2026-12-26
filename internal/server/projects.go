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

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
	"github.com/efoncubierta/nabu/internal/extend"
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

func (s *Server) projects(r *http.Request) (any, error) {
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	return db.Projects(r.Context())
}

func (s *Server) project(r *http.Request) (any, error) {
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	p, err := db.Project(r.Context(), r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	p.Documents, err = db.Documents(r.Context(), p.ID)
	return p, err
}

func (s *Server) putProject(r *http.Request) (any, error) {
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	id := r.PathValue("project")
	if !projectName.MatchString(id) {
		return nil, bad("bad-name", "a project's name has small letters, numbers and dashes, such as little-science")
	}
	var q api.ProjectRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	p, err := db.Project(r.Context(), id)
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
		look, err := s.lookOf(r.Context(), p)
		if err != nil {
			return nil, err
		}
		if err := s.engine.Ask(r.Context(), look, "describe", &it, nil); err != nil {
			return nil, err
		}
		if len(it.Problems) > 0 {
			return nil, &api.Error{Status: 422, Code: "does-not-fit", Message: it.Problems[0].Message, Problems: it.Problems}
		}
	}
	if p, err = db.PutProject(r.Context(), p); err != nil || q.Style == "" && q.Lang == "" {
		return p, err
	}
	p.Breaks, err = s.broken(r.Context(), p)
	return p, err
}

// broken checks everything in a project.
func (s *Server) broken(ctx context.Context, p api.Project) (out []api.Broken, err error) {
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	look, err := s.lookOf(ctx, p)
	if err != nil {
		return nil, err
	}
	all, err := db.Documents(ctx, p.ID)
	if err != nil {
		return nil, err
	}
	for _, d := range all {
		if d, err = db.Document(ctx, p.ID, d.ID, 0); err != nil {
			return nil, err
		}
		m, err := s.in(ctx, p, look, d.ID, d.Content, nil)
		if err != nil {
			return nil, err
		}
		a, err := s.look(ctx, m, false)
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
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	p, err := db.Project(r.Context(), r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	e := matter{project: p, look: engine.Look{Style: p.Style, Lang: p.Lang}, id: p.ID, kind: "project"}.event("before", "remove")
	if _, err := s.before(r.Context(), e); err != nil {
		return nil, err
	}
	if err := db.RemoveProject(r.Context(), p.ID); err != nil {
		return nil, err
	}
	e.When = "after"
	s.tell(r.Context(), e)
	return map[string]string{"removed": p.ID}, nil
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
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	project, id := r.PathValue("project"), r.PathValue("id")
	if r.URL.Query().Get("revisions") == "true" {
		return db.Revisions(r.Context(), project, id)
	}
	n, err := number(r, "revision")
	if err != nil {
		return nil, err
	}
	return db.Document(r.Context(), project, id, n)
}

// save keeps a document that can be drawn, also with things to put right. One that can't be drawn is refused.
func (s *Server) save(r *http.Request) (any, error) {
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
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
	p, err := db.Project(ctx, r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	if len(q.Patch) > 0 {
		if q.Base == 0 {
			return nil, bad("no-base", "a patch needs base, the revision it was made for")
		}
		was, err := db.Document(ctx, p.ID, id, q.Base)
		if err != nil {
			return nil, err
		}
		if q.Content, err = patched(was.Content, q.Patch, q.Base); err != nil {
			return nil, err
		}
	}
	if !json.Valid(q.Content) {
		return nil, bad("not-json", "the content is not JSON")
	}
	look, err := s.lookOf(ctx, p)
	if err != nil {
		return nil, err
	}
	before := matter{look: look, project: p, id: id, kind: s.with.KindOf(q.Content), content: q.Content}.event("before", "save")
	before.Revision = q.Base
	if q.Content, err = s.before(ctx, before); err != nil {
		return nil, err
	}
	d, err := s.read(q.Content)
	if err != nil {
		return nil, err
	}
	if d.ID != id {
		return nil, bad("wrong-id", "the content has the id %q, and it is being saved as %s", d.ID, id)
	}
	m, err := s.in(ctx, p, look, id, q.Content, nil)
	if err != nil {
		return nil, err
	}
	if m.kind == "kit" {
		return nil, bad("wrong-kind", "a kit is not kept in a project. Save it as a kit, and give it to the project in its style")
	}
	var small bytes.Buffer
	if err := json.Compact(&small, q.Content); err != nil {
		return nil, err
	}
	m.content = small.Bytes()
	// Parts without a place get one here, once, so a later version of Nabu can't move them.
	var done struct {
		Doc    json.RawMessage
		Placed []string
	}
	if k, ok := s.with.Kind(m.kind); ok && k.By == nil && !says(m.content) {
		if err := s.engine.Ask(ctx, m.look, "finish", &done, nil, m.content); err != nil {
			return nil, err
		}
		m.content = done.Doc
	}
	d.Content = m.content
	a, err := s.look(ctx, m, false)
	if err != nil {
		return nil, err
	}
	a.Placed = done.Placed
	if err := undrawable(id, a.Problems); err != nil {
		return nil, err
	}
	d.Problems = len(a.Problems)
	n, err := db.Save(ctx, p.ID, d, q.Base)
	if err != nil {
		return nil, err
	}
	after := m.event("after", "save")
	after.Revision = n
	s.tell(ctx, after)
	out := api.SaveResponse{ID: id, Kind: d.Kind, Revision: n, CheckResponse: a}
	others, err := s.users(ctx, p.ID, id)
	if err != nil {
		return nil, err
	}
	for _, other := range others {
		m, err := s.in(ctx, p, look, other.ID, other.Content, nil)
		if err != nil {
			return nil, err
		}
		b, err := s.look(ctx, m, false)
		if err != nil {
			return nil, err
		}
		if len(b.Problems) > 0 {
			out.Breaks = append(out.Breaks, api.Broken{ID: other.ID, Problems: b.Problems})
		}
	}
	return out, nil
}

// users gives the documents of a project that use another one.
func (s *Server) users(ctx context.Context, project, id string) ([]api.Document, error) {
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	all, err := db.Documents(ctx, project)
	if err != nil {
		return nil, err
	}
	var out []api.Document
	for _, d := range all {
		if k, _ := s.with.Kind(d.Kind); len(k.Uses) == 0 || d.ID == id {
			continue
		}
		if d, err = db.Document(ctx, project, d.ID, 0); err != nil {
			return nil, err
		}
		if slices.Contains(s.needs(d.Kind, d.Content), id) {
			out = append(out, d)
		}
	}
	return out, nil
}

func (s *Server) remove(r *http.Request) (any, error) {
	db, err := s.saved(r.Context())
	if err != nil {
		return nil, err
	}
	project, id := r.PathValue("project"), r.PathValue("id")
	base, err := number(r, "base")
	if err != nil {
		return nil, err
	}
	d, err := db.Document(r.Context(), project, id, 0)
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
	p, err := db.Project(r.Context(), project)
	if err != nil {
		return nil, err
	}
	e := matter{look: engine.Look{Style: p.Style, Lang: p.Lang}, project: p, id: id, kind: d.Kind, content: d.Content}.event("before", "remove")
	e.Revision = d.Revision
	if _, err := s.before(r.Context(), e); err != nil {
		return nil, err
	}
	d.Content, d.Problems = nil, 0
	n, err := db.Save(r.Context(), project, d, base)
	if err != nil {
		return nil, err
	}
	e.When, e.Revision, e.Content = "after", n, nil
	s.tell(r.Context(), e)
	return api.Revision{Revision: n, Removed: true}, nil
}

// asked is what an export is like if nobody says.
var asked = api.ExportRequest{Theme: "light", FPS: 30, Size: 1080}

func (s *Server) export(r *http.Request) (any, error) {
	ctx, q := r.Context(), asked
	if err := read(r, &q); err != nil {
		return nil, err
	}
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	p, err := db.Project(ctx, r.PathValue("project"))
	if err != nil {
		return nil, err
	}
	look, err := s.lookOf(ctx, p)
	if err != nil {
		return nil, err
	}
	all, err := db.Documents(ctx, p.ID)
	if err != nil {
		return nil, err
	}
	return s.begin(ctx, q, p, look, all, func(id string) (api.Document, error) { return db.Document(ctx, p.ID, id, 0) })
}

// begin starts an export of some of the documents there are. It does not know if they were saved or sent.
func (s *Server) begin(ctx context.Context, q api.ExportRequest, p api.Project, look engine.Look, all []api.Document, get func(id string) (api.Document, error)) (any, error) {
	x, err := s.exporter(q.Kind)
	if err != nil {
		return nil, err
	}
	fits := func(kind string) bool { return len(x.Of) == 0 || slices.Contains(x.Of, kind) }
	switch {
	case !x.Many && len(q.Documents) != 1:
		return nil, bad("bad-option", "%s needs one document", q.Kind)
	case q.Theme != "light" && q.Theme != "dark":
		return nil, bad("bad-option", "theme is light or dark")
	case q.FPS < 1 || q.FPS > 60 || q.Size < 360 || q.Size > 2160 || q.Size%36 != 0:
		return nil, bad("bad-option", "fps is 1 to 60, and size is 360 to 2160 in steps of 36, such as 720, 1080 or 2160")
	case q.From < 0 || q.To < 0:
		return nil, bad("bad-option", "from and to are seconds")
	}
	if len(q.Documents) == 0 {
		for _, d := range all {
			if fits(d.Kind) {
				q.Documents = append(q.Documents, d.ID)
			}
		}
		if len(q.Documents) == 0 {
			return nil, bad("empty", "there is nothing here yet to make this from")
		}
	}
	w, seen := exports.Work{ExportRequest: q, Project: p, Look: look}, map[string]bool{}
	w.Workspace, _ = roomOf(ctx)
	var add func(id string) error
	add = func(id string) error {
		if seen[id] {
			return nil
		}
		seen[id] = true
		d, err := get(id)
		if err != nil {
			return err
		}
		w.Documents = append(w.Documents, d)
		for _, u := range s.needs(d.Kind, d.Content) {
			if err := add(u); err != nil && !(absent(err) && d.Kind != "deck") { // what an extension misses is for its check to tell
				return err
			}
		}
		return nil
	}
	for _, id := range q.Documents {
		if err := add(id); err != nil {
			return nil, err
		}
	}
	for _, d := range w.Documents {
		if slices.Contains(q.Documents, d.ID) && !fits(d.Kind) {
			return nil, bad("bad-option", "%s is made from a %s, and %s is a %s", q.Kind, strings.Join(x.Of, " or "), d.ID, d.Kind)
		}
	}
	e := matter{look: look, project: p}.event("before", "export")
	e.Export, e.Of = &api.Export{Project: p.ID, Kind: q.Kind}, docs(w.Documents)
	if _, err := s.before(ctx, e); err != nil {
		return nil, err
	}
	if x.By != nil {
		where := e.Project
		w.With = slices.Contains(x.With, "material")
		w.Make = func(ctx context.Context, material []extend.File) ([]extend.File, error) {
			return x.Make(ctx, where, q, docs(w.Documents), material)
		}
	}
	w.Ready = func(made api.Export) {
		e.When, e.Export = "after", &made
		s.tell(context.WithoutCancel(ctx), e)
	}
	return s.exports.Start(w)
}

func (s *Server) exported(r *http.Request) (any, error) {
	room, _ := roomOf(r.Context())
	return s.exports.Get(room, r.PathValue("export"))
}

func (s *Server) removeExport(r *http.Request) (any, error) {
	room, _ := roomOf(r.Context())
	return map[string]string{"removed": r.PathValue("export")}, s.exports.Remove(room, r.PathValue("export"))
}

func (s *Server) file(r *http.Request) (any, error) {
	room, _ := roomOf(r.Context())
	path, err := s.exports.File(room, r.PathValue("export"), r.PathValue("path"))
	return onDisk(path), err
}
