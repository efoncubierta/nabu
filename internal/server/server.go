// Package server answers Nabu's API. Every way into Nabu ends here.
package server

import (
	"cmp"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/mcpserver"
	"github.com/efoncubierta/nabu/internal/needs"
	"github.com/efoncubierta/nabu/internal/store"
)

// Server is the API and, at /mcp, the MCP server.
type Server struct {
	Token   string
	Folder  string // with styles and kits of its own
	Version string
	// Public is true if other computers may ask. Otherwise only requests addressed to this one are answered.
	Public bool
	// Catalogue is whether there is a page to look at everything, in catalogue.go.
	Catalogue bool

	engine  *engine.Engine
	source  fs.FS
	store   *store.Store // nil if it keeps nothing. Only saved, in workspaces.go, may read it
	exports *exports.Exports
	last    atomic.Int64
	busy    atomic.Int64
	with    *extend.Set // Nabu's own kinds and exports, and those of the extensions
	mu      sync.Mutex
	fine    map[[32]byte]bool // kits that were sent, and can be drawn
}

const (
	biggest = 8 << 20  // of a request, in bytes. A complete one has every kit and scene
	louder  = 32 << 20 // of one for files, which can bring the sounds of a video
)

// New makes a server. Exports are made in a folder in data, and go to files when they are finished. Without a store it has no workspaces, and keeps nothing else. Without extensions, with is extend.New().
func New(source fs.FS, folder, data string, db *store.Store, files *exports.Files, token, version string, with *extend.Set) *Server {
	s := &Server{Token: token, Folder: folder, Version: version, Catalogue: true, source: source, store: db, with: with, fine: map[[32]byte]bool{}}
	s.engine = engine.New(source, folder, with.Files()...)
	if db != nil {
		db.Current = func(ctx context.Context, content json.RawMessage) (json.RawMessage, error) {
			content, _, err := s.engine.Current(ctx, content)
			return content, err
		}
	}
	with.Run = s.inside
	s.exports = exports.New(s.engine, source, filepath.Join(data, "making"), files)
	s.exports.Check = s.checkWork
	s.last.Store(time.Now().UnixNano())
	return s
}

func (s *Server) Close() {
	s.exports.Close()
	s.engine.Close()
}

// Idle is how long ago the last answer was.
func (s *Server) Idle() time.Duration {
	if s.busy.Load() > 0 || s.exports.Busy() {
		s.last.Store(time.Now().UnixNano())
		return 0
	}
	return time.Since(time.Unix(0, s.last.Load()))
}

// missing is what a server needs and isn't there: a browser for everything, and ffmpeg for videos.
func missing() (out []string) {
	if _, err := chrome.Find(""); err != nil {
		out = append(out, err.Error())
	}
	if m := needs.Missing(); m != "" {
		out = append(out, m)
	}
	return out
}

// able tells at once, and all together, what a video needs and isn't there.
func able(kind string) error {
	if m := missing(); (kind == "video" || kind == "all") && len(m) > 0 {
		return &api.Error{Status: 503, Code: "not-installed", Message: strings.Join(m, "\n")}
	}
	return nil
}

// Routes are the requests of the API. openapi.json describes the same ones; a test compares them.
func (s *Server) Routes() map[string]func(*http.Request) (any, error) {
	return map[string]func(*http.Request) (any, error){
		"GET /v1/health": func(*http.Request) (any, error) {
			return api.Health{Name: "nabu", Version: s.Version, Folder: s.Folder, Workspaces: s.store != nil, Catalogue: s.Catalogue, Missing: missing()}, nil
		},
		"GET /v1/openapi.json":                  func(*http.Request) (any, error) { return json.RawMessage(api.Spec), nil },
		"GET /v1/extensions":                    func(*http.Request) (any, error) { return s.with.List(), nil },
		"GET /v1/styles":                        s.styles,
		"GET /v1/figures":                       func(*http.Request) (any, error) { return s.engine.Figures() },
		"GET /v1/styles/{style}":                s.style,
		"GET /v1/styles/{style}/schemas/{kind}": s.schema,
		"POST /v1/describe":                     s.describe,
		"POST /v1/check":                        s.check,
		"POST /v1/render":                       s.render,

		"GET /v1/kits":          func(r *http.Request) (any, error) { return s.allKits(r.Context()) },
		"GET /v1/kits/{kit}":    s.kit,
		"PUT /v1/kits/{kit}":    s.saveKit,
		"DELETE /v1/kits/{kit}": s.removeKit,

		"GET /v1/projects":                                s.projects,
		"GET /v1/projects/{project}":                      s.project,
		"PUT /v1/projects/{project}":                      s.putProject,
		"DELETE /v1/projects/{project}":                   s.removeProject,
		"GET /v1/projects/{project}/documents/{id...}":    s.document,
		"PUT /v1/projects/{project}/documents/{id...}":    s.save,
		"DELETE /v1/projects/{project}/documents/{id...}": s.remove,
		"POST /v1/projects/{project}/exports":             s.export,
		"POST /v1/exports":                                s.make,
		"GET /v1/exports/{export}":                        s.exported,
		"DELETE /v1/exports/{export}":                     s.removeExport,
		"GET /v1/exports/{export}/files/{path...}":        s.file,

		"GET /v1/workspaces":                s.workspaces,
		"DELETE /v1/workspaces/{workspace}": s.removeWorkspace,
	}
}

// Handler answers everything, after checking who asks.
func (s *Server) Handler() http.Handler {
	open := http.NewServeMux()
	for route, answer := range s.Routes() {
		open.HandleFunc(route, func(w http.ResponseWriter, r *http.Request) {
			most := int64(biggest)
			if strings.HasSuffix(route, "/exports") {
				most = louder
			}
			r.Body = http.MaxBytesReader(w, r.Body, most)
			out, err := answer(r)
			if err != nil {
				fail(w, err)
				return
			}
			if f, ok := out.(opened); ok {
				defer f.Close()
				w.Header().Set("X-Content-Type-Options", "nosniff")
				http.ServeContent(w, r, f.name, time.Time{}, f)
				return
			}
			reply(w, 200, out)
		})
	}
	open.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		fail(w, noSuch(r))
	})
	// MCP asks the same API, without leaving the process.
	inside := &api.Client{Base: "http://nabu", HTTP: &http.Client{Transport: direct{open}}}
	all := http.NewServeMux()
	all.Handle("/mcp", mcpserver.HTTP(func(context.Context) (*api.Client, error) { return inside, nil }, s.Version))
	all.Handle("/", open)
	everywhere := http.NewServeMux()
	everywhere.Handle("/workspaces/{workspace}/", rooms(all))
	everywhere.Handle("/", all)
	return s.guard(everywhere, s.catalogue())
}

func noSuch(r *http.Request) error {
	return &api.Error{Status: 404, Code: "no-such-request", Message: r.Method + " " + r.URL.Path + " is not part of the API: see /v1/openapi.json"}
}

// direct passes a request to a handler.
type direct struct{ to http.Handler }

func (d direct) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.Body == nil {
		r.Body = http.NoBody
	}
	w := httptest.NewRecorder()
	d.to.ServeHTTP(w, r)
	return w.Result(), nil
}

// guard lets in whoever has the token. A local port can be reached by any page in a browser, so a request
// that comes from a page, or that was sent to another name, is refused even before that.
func (s *Server) guard(next, catalogue http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "GET" && r.URL.Path == "/healthz" { // for whatever keeps the server alive, which has no token
			if s.store != nil && s.store.Ping(r.Context()) != nil {
				fail(w, &api.Error{Status: 503, Code: "no-database", Message: "the database does not answer"})
				return
			}
			reply(w, 200, map[string]bool{"ok": true})
			return
		}
		s.busy.Add(1)
		defer func() { s.last.Store(time.Now().UnixNano()); s.busy.Add(-1) }()
		if !s.Public && !loopback(r.Host) {
			fail(w, &api.Error{Status: 403, Code: "wrong-host", Message: "this server only answers on this computer"})
			return
		}
		if s.Catalogue && strings.HasPrefix(r.URL.Path, "/catalogue/") { // the only page, with a key of its own
			catalogue.ServeHTTP(w, r)
			return
		}
		if r.Header.Get("Origin") != "" {
			fail(w, &api.Error{Status: 403, Code: "from-a-page", Message: "requests from web pages are not allowed"})
			return
		}
		token, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if subtle.ConstantTimeCompare([]byte(token), []byte(s.Token)) != 1 {
			fail(w, &api.Error{Status: 401, Code: "no-token", Message: "the token is missing or wrong"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func loopback(host string) bool {
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	ip := net.ParseIP(strings.Trim(host, "[]"))
	return host == "localhost" || ip != nil && ip.IsLoopback()
}

func reply(w http.ResponseWriter, status int, out any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	e := json.NewEncoder(w)
	e.SetEscapeHTML(false)
	e.Encode(out)
}

func fail(w http.ResponseWriter, err error) {
	var known *api.Error
	var big *http.MaxBytesError
	switch {
	case errors.As(err, &known):
	case errors.As(err, &big):
		known = &api.Error{Status: 413, Code: "too-big", Message: "a request can be 8 MB at most, and one for files with sounds 32 MB"}
	default:
		slog.Error("request failed", "error", err)
		known = &api.Error{Status: 500, Code: "failed", Message: err.Error()}
	}
	reply(w, known.Status, map[string]any{"error": known})
}

// format finds a kind of document that somebody wants to write. A kit is one here.
func (s *Server) format(name string) (extend.Kind, error) {
	k, ok := s.with.Kind(name)
	if !ok && name != "kit" {
		return k, &api.Error{Status: 404, Code: "no-such-format", Message: "there is no format called " + name + ". There is: " + strings.Join(s.kinds(), ", ")}
	}
	k.ID = name
	return k, nil
}

func (s *Server) style(r *http.Request) (any, error) {
	q := r.URL.Query()
	return s.about(r.Context(), api.StyleRequest{Style: r.PathValue("style"), Lang: q.Get("lang"), For: q.Get("for")})
}

func (s *Server) about(ctx context.Context, q api.StyleRequest) (any, error) {
	look, err := s.lookFor(ctx, q.Style, q.Lang, q.Kits)
	if err != nil {
		return nil, err
	}
	out := map[string]any{}
	if err := s.engine.Ask(ctx, look, "describe", &out, nil); err != nil {
		return nil, err
	}
	out["name"] = q.Style
	if q.For != "" {
		kind, err := s.format(q.For)
		if err != nil {
			return nil, err
		}
		if kind.By != nil {
			if how := kind.File(".md"); how != nil {
				out["how"] = string(how)
			}
			if example := kind.File(".example.json"); json.Valid(example) {
				out["example"] = json.RawMessage(example)
			}
			return out, nil
		}
		how, err := fs.ReadFile(s.source, "api/guides/"+kind.ID+".md")
		if err != nil {
			return nil, err
		}
		out["how"] = string(how)
		if kind.ID == "board" { // each set of figures says how to write its own
			more, err := s.engine.Guide(look)
			if err != nil {
				return nil, err
			}
			out["how"] = string(how) + more
		}
		if example := s.engine.Example(ctx, q.Style, kind.ID); example != nil {
			out["example"] = example
		}
	}
	return out, nil
}

func (s *Server) schema(r *http.Request) (any, error) {
	kind, err := s.format(r.PathValue("kind"))
	if err != nil {
		return nil, err
	}
	if kind.By != nil {
		return json.RawMessage(kind.File(".json")), nil
	}
	look, err := s.lookFor(r.Context(), r.PathValue("style"), "", nil)
	if err != nil {
		return nil, err
	}
	var out json.RawMessage
	return &out, s.engine.Ask(r.Context(), look, "schema", &out, nil, kind.ID)
}

func read(r *http.Request, into any) error {
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if err := d.Decode(into); err != nil {
		var big *http.MaxBytesError
		if errors.As(err, &big) {
			return err
		}
		return &api.Error{Status: 400, Code: "not-json", Message: "the request can't be read: " + err.Error()}
	}
	return nil
}

// which finds what a request is about: its style, its content, and the documents it uses.
func (s *Server) which(r *http.Request, q api.Which) (m matter, err error) {
	sent := len(q.Scene) > 0 && string(q.Scene) != "null"
	n := 0
	for _, one := range []bool{sent, q.Document != "", q.Kit != ""} {
		if one {
			n++
		}
	}
	if n != 1 {
		return m, &api.Error{Status: 400, Code: "no-scene", Message: "send a scene, or name a project and a document in it, or a kit"}
	}
	ctx := r.Context()
	if q.Kit != "" { // from here on, it is as if it had been sent
		k, err := s.findKit(ctx, q.Kit, q.Revision)
		if err != nil {
			return m, err
		}
		q.Scene, sent = k.Content, true
	}
	if sent {
		if q.Scene, m.from, err = s.engine.Current(ctx, q.Scene); err != nil {
			return m, err
		}
	}
	m.content, m.kind = q.Scene, s.with.KindOf(q.Scene)
	var about struct{ ID, Base, Lang string }
	if sent {
		json.Unmarshal(q.Scene, &about)
		m.id = about.ID
	}
	// A kit is drawn by its base, whatever else is asked for.
	if about.Base != "" {
		if q.Style != "" && s.engine.IsStyle(q.Style) { // to see it in another style
			about.Base = q.Style
		}
		m.kind = "kit"
		m.look, err = s.lookFor(ctx, about.Base, cmp.Or(q.Lang, about.Lang), q.Kits)
		return m, err
	}
	if q.Project == "" {
		if !sent {
			return m, &api.Error{Status: 400, Code: "no-project", Message: "say which project the document is in"}
		}
		if m.look, err = s.lookFor(ctx, q.Style, q.Lang, q.Kits); err != nil {
			return m, err
		}
		m.documents, err = s.used(ctx, m.look, q.Uses)
		return m, err
	}
	db, err := s.saved(ctx)
	if err != nil {
		return m, err
	}
	p, err := db.Project(ctx, q.Project)
	if err != nil {
		return m, err
	}
	id, content := m.id, q.Scene
	if !sent {
		d, err := db.Document(ctx, q.Project, q.Document, q.Revision)
		if err != nil {
			return m, err
		}
		id, content = d.ID, d.Content
	}
	p.Style, p.Lang = cmp.Or(q.Style, p.Style), cmp.Or(q.Lang, p.Lang)
	look, err := s.lookFor(ctx, p.Style, p.Lang, q.Kits)
	if err != nil {
		return m, err
	}
	uses, err := s.used(ctx, look, q.Uses)
	if err != nil {
		return m, err
	}
	from := m.from
	m, err = s.in(ctx, p, look, id, content, uses)
	m.from = from
	return m, err
}

// used are the documents that came with a request, for the one that uses them.
func (s *Server) used(ctx context.Context, look engine.Look, contents []json.RawMessage) (map[string]api.Document, error) {
	out := map[string]api.Document{}
	all, err := s.sent(ctx, look, contents)
	for _, d := range all {
		out[d.ID] = d
	}
	return out, err
}

func (s *Server) check(r *http.Request) (any, error) {
	var q api.CheckRequest
	if err := read(r, &q); err != nil {
		return nil, err
	}
	m, err := s.which(r, q.Which)
	if err != nil {
		return nil, err
	}
	return s.look(r.Context(), m, q.Fix)
}

// look finds what is wrong. Every check of a document ends here, so that what an extension adds shows everywhere.
func (s *Server) look(ctx context.Context, m matter, fix bool) (a api.CheckResponse, err error) {
	if k, ok := s.with.Kind(m.kind); m.kind != "kit" && (!ok || k.By != nil || says(m.content)) {
		a.Problems, err = s.brought(ctx, m)
		a.Left = len(a.Problems)
	} else {
		var it struct {
			api.CheckResponse
			Doc json.RawMessage
		}
		err = s.engine.Ask(ctx, m.look, "check", &it, nil, m.content, m.scenes())
		if a = it.CheckResponse; fix || m.from > 0 {
			a.Scene = m.content // the fix is a patch for this one, and not for the one in an older format
		}
		if fix {
			a.Scene = it.Doc
		}
		a.Upgraded = m.from
	}
	if err != nil {
		return a, err
	}
	if undrawable("", a.Problems) == nil { // what can't be read is not worth an opinion
		more, err := s.with.Rules(ctx, m.of(), m.self(), m.used())
		if err != nil {
			return a, err
		}
		a.Problems, a.Left = append(a.Problems, more...), a.Left+len(more)
	}
	if a.Problems == nil {
		a.Problems = []api.Problem{}
	}
	a.OK = len(a.Problems) == 0
	return a, nil
}

// says tells if a document names its kind, which only those of an extension do.
func says(content json.RawMessage) bool {
	var d struct{ Kind json.RawMessage }
	return json.Unmarshal(content, &d) == nil && d.Kind != nil
}

func (s *Server) render(r *http.Request) (any, error) {
	q := api.RenderRequest{Format: "png", Theme: "light", Scale: 1}
	if err := read(r, &q); err != nil {
		return nil, err
	}
	m, err := s.which(r, q.Which)
	if err != nil {
		return nil, err
	}
	if k, ok := s.with.Kind(m.kind); ok && k.By != nil {
		return nil, bad("not-a-picture", "a %s is not something to draw. Its files come from an export: %s", m.kind, cmp.Or(s.ways(m.kind), "and there is none for it here"))
	}
	look, content, scenes := m.look, m.content, m.scenes()
	bad := func(m string) error { return &api.Error{Status: 400, Code: "bad-option", Message: m} }
	switch {
	case q.Format != "png" && q.Format != "svg" && q.Format != "outline":
		return nil, bad("format is png, svg or outline")
	case q.Theme != "light" && q.Theme != "dark":
		return nil, bad("theme is light or dark")
	case !(q.Scale > 0 && q.Scale <= 4):
		return nil, bad("scale is more than 0 and 4 at most")
	case q.Step < 0:
		return nil, bad("steps count from 1, and 0 is the last one")
	case q.Grey && q.Format != "png":
		return nil, bad("grey is for a PNG")
	case q.All && (q.Format != "png" || q.Step > 0):
		return nil, bad("all steps on one sheet is a PNG, and has no step")
	}
	ctx := r.Context()
	var wrong []api.Problem
	if err := s.engine.Ask(ctx, look, "blocked", &wrong, nil, content, scenes); err != nil {
		return nil, err
	}
	if len(wrong) > 0 {
		return nil, &api.Error{Status: 422, Code: "cannot-draw", Message: "it can't be drawn until these are fixed", Problems: wrong}
	}
	var a api.RenderResponse
	if q.Format == "outline" {
		return &a, s.engine.Ask(ctx, look, "outline", &a.Outline, nil, content, scenes)
	}
	var steps struct{ Steps []any }
	if err := s.engine.Ask(ctx, look, "outline", &steps, nil, content, scenes); err != nil {
		return nil, err
	}
	if q.Step > len(steps.Steps) {
		return nil, bad("the scene has fewer steps than that")
	}
	how := map[string]any{"lang": look.Lang, "step": q.Step, "all": q.All, "tall": q.Tall, "caption": q.Caption, "theme": q.Theme, "grey": q.Grey}
	var shown struct {
		Width, Height int
		Alt           string
	}
	err = s.engine.Ask(ctx, look, "show", &shown, func(ctx context.Context, tab *chrome.Tab) (err error) {
		if q.Format == "svg" {
			var text string
			err = tab.Eval(ctx, "nabu.svg()", &text)
			a.Mime, a.Data = "image/svg+xml", []byte(text)
			return err
		}
		a.Mime = "image/png"
		a.Data, err = tab.Picture(ctx, chrome.Size{Width: shown.Width, Height: shown.Height, Scale: q.Scale})
		return err
	}, content, how, scenes)
	a.Width, a.Height, a.Alt = shown.Width, shown.Height, shown.Alt
	return a, err
}
