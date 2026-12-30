package server

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"path"
	"slices"
	"strings"

	jsonpatch "github.com/evanphx/json-patch/v5"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
)

func absent(err error) bool {
	var known *api.Error
	return errors.As(err, &known) && known.Status == 404
}

// starters are the kits in files: those of the folder it works on first, then those of the extensions, and then the ones that come with Nabu.
func (s *Server) starters(ctx context.Context) ([]api.Kit, error) {
	out := []api.Kit{}
	for _, root := range append(append([]fs.FS{os.DirFS(s.Folder)}, s.with.Files()...), s.source) {
		files, err := fs.Glob(root, "kits/*.json")
		if err != nil {
			return nil, err
		}
		for _, f := range files {
			id := strings.TrimSuffix(path.Base(f), ".json")
			if slices.ContainsFunc(out, func(k api.Kit) bool { return k.ID == id }) {
				continue
			}
			b, err := fs.ReadFile(root, f)
			if err != nil {
				return nil, err
			}
			if now, _, err := s.engine.Current(ctx, b); err == nil { // one that is too new is refused when somebody uses it, and not all the others with it
				b = now
			}
			k := api.Kit{Starter: true}
			if json.Unmarshal(b, &k) == nil && k.ID == id {
				k.Problems, k.Revision, k.Content = 0, 0, b
				out = append(out, k)
			}
		}
	}
	return out, nil
}

// findKit gives a kit that was saved, or else a starter.
func (s *Server) findKit(ctx context.Context, id string, revision int) (api.Kit, error) {
	var k api.Kit
	db, err := s.saved(ctx)
	if err == nil {
		k, err = db.Kit(ctx, id, revision)
	}
	if err == nil || !absent(err) || revision > 0 {
		return k, err
	}
	all, bad := s.starters(ctx)
	if bad != nil {
		return k, bad
	}
	if i := slices.IndexFunc(all, func(k api.Kit) bool { return k.ID == id }); i >= 0 {
		k = all[i]
		k.Content, _, err = s.engine.Current(ctx, k.Content)
		return k, err
	}
	return k, err
}

// kitFor is findKit for a name that is no style. If it is no kit either, it says what there is.
func (s *Server) kitFor(ctx context.Context, id string, revision int) (api.Kit, error) {
	k, err := s.findKit(ctx, id, revision)
	if !absent(err) || revision > 0 {
		return k, err
	}
	all, err := s.looks(ctx)
	if err != nil {
		return k, err
	}
	var names []string
	for _, l := range all {
		names = append(names, l.Name)
	}
	there := strings.Join(names, ", ")
	if id == "" {
		return k, bad("no-style", "say which style: %s", there)
	}
	sets, err := s.engine.Figures()
	if err != nil {
		return k, err
	}
	for i, set := range sets {
		there += map[bool]string{true: ". Sets of figures: ", false: ", "}[i == 0] + set.Name
	}
	return k, &api.Error{Status: 404, Code: "no-such-style", Message: "there is no style called " + id + ". There is: " + there}
}

func (s *Server) allKits(ctx context.Context) ([]api.Kit, error) {
	out := []api.Kit{}
	if db, err := s.saved(ctx); err == nil {
		if out, err = db.Kits(ctx); err != nil {
			return nil, err
		}
	}
	more, err := s.starters(ctx)
	for _, k := range more {
		if !slices.ContainsFunc(out, func(o api.Kit) bool { return o.ID == k.ID }) {
			k.Content = nil
			out = append(out, k)
		}
	}
	slices.SortFunc(out, func(a, b api.Kit) int { return strings.Compare(a.ID, b.ID) })
	return out, err
}

// styles are what a scene can be drawn in: the styles, and then the kits.
func (s *Server) styles(r *http.Request) (any, error) { return s.looks(r.Context()) }

func (s *Server) looks(ctx context.Context) ([]api.Style, error) {
	out, err := s.engine.Styles()
	if err != nil {
		return nil, err
	}
	kits, err := s.allKits(ctx)
	for _, k := range kits {
		if !s.engine.IsStyle(k.ID) {
			out = append(out, api.Style{Name: k.ID, Title: k.Title, About: k.About, Base: k.Base, BuiltIn: k.Starter})
		}
	}
	return out, err
}

func (s *Server) kit(r *http.Request) (any, error) {
	id := r.PathValue("kit")
	if r.URL.Query().Get("revisions") == "true" {
		db, err := s.saved(r.Context())
		if err != nil {
			return nil, err
		}
		return db.KitRevisions(r.Context(), id)
	}
	n, err := number(r, "revision")
	if err != nil {
		return nil, err
	}
	return s.findKit(r.Context(), id, n)
}

// adopt makes the starters in a look the user's own, so that a new version of Nabu can't change what was made with them.
func (s *Server) adopt(ctx context.Context, style string) (string, error) {
	db, err := s.saved(ctx)
	if err != nil {
		return "", err
	}
	look, err := s.lookFor(ctx, style, "", nil)
	if err != nil {
		return "", err
	}
	if _, err := s.engine.Pin(look); err != nil {
		return "", err
	}
	for _, k := range look.Kits {
		if k.Revision > 0 {
			continue
		}
		var small bytes.Buffer
		if err := json.Compact(&small, k.Content); err != nil {
			return "", err
		}
		k.Content = small.Bytes()
		var known *api.Error
		if _, err := db.SaveKit(ctx, k, 0); err != nil && !(errors.As(err, &known) && known.Status == 409) { // or somebody did it at the same time
			return "", err
		}
	}
	if look, err = s.lookFor(ctx, style, "", nil); err != nil {
		return "", err
	}
	return s.engine.Pin(look)
}

// readKit reads what a kit says about itself, in the newest format, and says which one it was in if that is older.
func (s *Server) readKit(ctx context.Context, content json.RawMessage) (k api.Kit, from int, err error) {
	if content, from, err = s.engine.Current(ctx, content); err != nil {
		return k, 0, err
	}
	if err := json.Unmarshal(content, &struct {
		ID, Title, About, Base *string
	}{&k.ID, &k.Title, &k.About, &k.Base}); err != nil {
		return k, 0, bad("not-json", "the content is not a kit: %s", err)
	}
	if !projectName.MatchString(k.ID) {
		return k, 0, bad("bad-name", "a kit's id has small letters, numbers and dashes, such as my-garden, and %q does not", k.ID)
	}
	if s.engine.IsStyle(k.ID) {
		return k, 0, bad("bad-name", "there is a style called %s, so a kit needs another name", k.ID)
	}
	if s.engine.IsSet(k.ID) {
		return k, 0, bad("bad-name", "there is a set of figures called %s, so a kit needs another name", k.ID)
	}
	if !s.engine.IsStyle(k.Base) {
		return k, 0, bad("no-such-base", "base is the style that draws the kit, and there is none called %q", k.Base)
	}
	var small bytes.Buffer
	err = json.Compact(&small, content)
	k.Content = small.Bytes()
	return k, from, err
}

func (s *Server) saveKit(r *http.Request) (any, error) {
	ctx, id := r.Context(), r.PathValue("kit")
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	var q api.SaveRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	if (len(q.Content) > 0) == (len(q.Patch) > 0) {
		return nil, bad("no-content", "send the whole content, or a patch")
	}
	if len(q.Patch) > 0 {
		was, err := s.findKit(ctx, id, q.Base)
		if err != nil {
			return nil, err
		}
		if q.Base == 0 && was.Revision > 0 {
			return nil, bad("no-base", "a patch needs base, the revision it was made for. %s is at %d", id, was.Revision)
		}
		if q.Content, err = patched(was.Content, q.Patch, q.Base); err != nil {
			return nil, err
		}
	}
	if !json.Valid(q.Content) {
		return nil, bad("not-json", "the content is not JSON")
	}
	k, from, err := s.readKit(ctx, q.Content)
	if err != nil {
		return nil, err
	}
	if k.ID != id {
		return nil, bad("wrong-id", "the content has the id %q, and it is being saved as %s", k.ID, id)
	}
	a, err := s.look(ctx, matter{look: engine.Look{Style: k.Base}, id: id, kind: "kit", content: k.Content}, false)
	if err != nil {
		return nil, err
	}
	if err := undrawable(id, a.Problems); err != nil {
		return nil, err
	}
	k.Problems, a.Upgraded = len(a.Problems), from
	n := 0
	if was, err := db.Kit(ctx, id, 0); err == nil && bytes.Equal(was.Content, k.Content) {
		n = was.Revision // nothing changed, so installing a kit again does no harm
	} else if n, err = db.SaveKit(ctx, k, q.Base); err != nil {
		return nil, err
	}
	out := api.SaveResponse{ID: id, Kind: "kit", Revision: n, CheckResponse: a}
	out.Behind, err = s.uses(ctx, id)
	return out, err
}

// uses lists the projects that have a kit, at any revision.
func (s *Server) uses(ctx context.Context, kit string) (out []string, err error) {
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	all, err := db.Projects(ctx)
	for _, p := range all {
		if slices.ContainsFunc(strings.Split(p.Style, ","), func(name string) bool { return strings.HasPrefix(name, kit+"@") }) {
			out = append(out, p.ID)
		}
	}
	return out, err
}

func (s *Server) removeKit(r *http.Request) (any, error) {
	ctx, id := r.Context(), r.PathValue("kit")
	db, err := s.saved(ctx)
	if err != nil {
		return nil, err
	}
	base, err := number(r, "base")
	if err != nil {
		return nil, err
	}
	k, err := db.Kit(ctx, id, 0)
	if err != nil {
		return nil, err
	}
	by, err := s.uses(ctx, id)
	if err != nil {
		return nil, err
	}
	if len(by) > 0 {
		return nil, &api.Error{Status: 409, Code: "in-use", Message: id + " is the style of " + strings.Join(by, ", ") + ". Give them another one first"}
	}
	k.Content, k.Problems = nil, 0
	n, err := db.SaveKit(ctx, k, base)
	if err != nil {
		return nil, err
	}
	return api.Revision{Revision: n, Removed: true}, nil
}

// patched applies a JSON Patch to what a revision had.
func patched(was, change json.RawMessage, base int) (json.RawMessage, error) {
	patch, err := jsonpatch.DecodePatch(change)
	if err != nil {
		return nil, bad("bad-patch", "the patch is not a JSON Patch: %s", err)
	}
	out, err := patch.Apply(was)
	if err != nil {
		return nil, bad("bad-patch", "the patch does not fit revision %d: %s", base, err)
	}
	return out, nil
}

// undrawable is the refusal of what can't be drawn.
func undrawable(id string, all []api.Problem) error {
	if slices.ContainsFunc(all, func(p api.Problem) bool { return p.Code == "shape" || p.Code == "meaning" }) {
		return &api.Error{Status: 422, Code: "cannot-draw", Message: id + " can't be drawn until these are fixed, so it is not used or saved", Problems: all}
	}
	return nil
}
