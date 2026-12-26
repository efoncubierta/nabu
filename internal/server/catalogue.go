package server

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"mime"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
)

// The catalogue is a page for whoever runs a server, to look at what is in it: the styles, the kits, and the projects of every
// workspace. It only reads. A browser never gets the token, but a key that opens this and nothing else.

// looks is how long a browser may go on looking after it came in with a key.
const looks = 12 * time.Hour

// readable is everything the page may ask of the API. Whatever is not here, it can't.
var readable = []string{
	"GET /v1/health", "GET /v1/styles", "GET /v1/styles/{style}", "GET /v1/kits", "GET /v1/kits/{kit}",
	"GET /v1/projects", "GET /v1/projects/{project}", "GET /v1/projects/{project}/documents/{id...}", "GET /v1/workspaces",
}

// catalogue answers /catalogue/, after checking who asks.
func (s *Server) catalogue() http.Handler {
	routes, asks := s.Routes(), http.NewServeMux()
	for _, route := range readable {
		asks.HandleFunc(route, func(w http.ResponseWriter, r *http.Request) {
			out, err := routes[route](r)
			if err != nil {
				fail(w, err)
				return
			}
			reply(w, 200, out)
		})
	}
	asks.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { fail(w, noSuch(r)) })
	any := http.NewServeMux()
	any.Handle("/workspaces/{workspace}/", rooms(asks))
	any.Handle("/", asks)

	shown := http.NewServeMux()
	shown.HandleFunc("GET /project/{project}/{path...}", s.shownProject)
	shown.HandleFunc("GET /style/{style}/{path...}", s.shownStyle)

	all := http.NewServeMux()
	all.Handle("/catalogue/api/", http.StripPrefix("/catalogue/api", any))
	all.Handle("GET /catalogue/shown/{workspace}/", http.StripPrefix("/catalogue", inRoom("/shown/", shown)))
	for name, file := range map[string]string{"{$}": "catalogue.html", "catalogue.css": "catalogue.css"} {
		all.HandleFunc("GET /catalogue/"+name, func(w http.ResponseWriter, _ *http.Request) {
			b, err := fs.ReadFile(s.source, "apps/site/src/"+file)
			send(w, file, b, err)
		})
	}
	all.HandleFunc("GET /catalogue/catalogue.js", func(w http.ResponseWriter, _ *http.Request) {
		js, err := s.engine.Catalogue()
		send(w, "catalogue.js", []byte(js), err)
	})
	return s.looker(all)
}

// looker lets in whoever comes with a key, and gives the browser one of its own to go on with.
func (s *Server) looker(next http.Handler) http.Handler {
	name := cookieName(s.Token)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		if other(r) {
			fail(w, &api.Error{Status: 403, Code: "from-a-page", Message: "requests from other web pages are not allowed"})
			return
		}
		if key := r.URL.Query().Get("key"); s.opens(key) {
			http.SetCookie(w, &http.Cookie{Name: name, Value: api.CatalogueKey(s.Token, time.Now().Add(looks)), Path: "/catalogue/", MaxAge: int(looks / time.Second), HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https"})
			http.Redirect(w, r, r.URL.Path, http.StatusSeeOther) // so that the key doesn't stay in the address
			return
		}
		if c, err := r.Cookie(name); err != nil || !s.opens(c.Value) {
			h.Set("Content-Type", "text/plain; charset=utf-8")
			w.WriteHeader(401)
			w.Write([]byte("This is the catalogue of a Nabu server. To open it:\n\n  nabu catalogue\n"))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// cookieName is different for each server, because all the ports of a computer share their cookies.
func cookieName(token string) string {
	h := hmac.New(sha256.New, []byte(token))
	h.Write([]byte("nabu cookie"))
	return "nabu-" + hex.EncodeToString(h.Sum(nil)[:6])
}

func (s *Server) opens(key string) bool {
	end, _, _ := strings.Cut(key, ".")
	until, err := strconv.ParseInt(end, 10, 64)
	at := time.Unix(until, 0)
	return err == nil && time.Now().Before(at) && hmac.Equal([]byte(key), []byte(api.CatalogueKey(s.Token, at)))
}

// other says if another page asks. Following a link from one is fine: it shows nothing to that page.
func other(r *http.Request) bool {
	if o := r.Header.Get("Origin"); o != "" {
		if u, err := url.Parse(o); err != nil || u.Host != r.Host {
			return true
		}
	}
	site := r.Header.Get("Sec-Fetch-Site")
	return (site == "cross-site" || site == "same-site") && r.Header.Get("Sec-Fetch-Mode") != "navigate"
}

func send(w http.ResponseWriter, name string, b []byte, err error) {
	if err != nil {
		fail(w, err)
		return
	}
	kind := mime.TypeByExtension(path.Ext(name))
	switch path.Ext(name) { // some computers have odd ideas about these
	case ".js":
		kind = "text/javascript; charset=utf-8"
	case ".json":
		kind = "application/json; charset=utf-8"
	case ".woff2":
		kind = "font/woff2"
	}
	w.Header().Set("Content-Type", kind)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Write(b)
}

// shownProject and shownStyle are materials, as the player reads them, that are made while somebody looks. So nothing is drawn or kept before.

func (s *Server) shownProject(w http.ResponseWriter, r *http.Request) {
	ctx, name := r.Context(), r.PathValue("path")
	b, err := func() ([]byte, error) {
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
		return s.shown(ctx, look, exports.Material{Name: p.ID, Title: p.Title, Lang: p.Lang, Words: p.Words}, name,
			func() ([]api.Document, error) { return db.Documents(ctx, p.ID) },
			func(id string) (json.RawMessage, error) {
				d, err := db.Document(ctx, p.ID, id, 0)
				return d.Content, err
			})
	}()
	send(w, name, b, err)
}

// shownStyle is a style, with or without kits, and the examples that come with it.
func (s *Server) shownStyle(w http.ResponseWriter, r *http.Request) {
	ctx, name, style := r.Context(), r.PathValue("path"), r.PathValue("style")
	b, err := func() ([]byte, error) {
		look, err := s.lookFor(ctx, style, r.URL.Query().Get("lang"), nil)
		if err != nil {
			return nil, err
		}
		examples := map[string]json.RawMessage{}
		return s.shown(ctx, look, exports.Material{Name: "examples", Title: style, Lang: "en"}, name,
			func() (all []api.Document, err error) {
				for _, kind := range s.with.Names() {
					var about struct{ ID string }
					if e := s.engine.Example(ctx, style, kind); e != nil && json.Unmarshal(e, &about) == nil {
						all = append(all, api.Document{ID: about.ID, Kind: kind})
						examples[about.ID] = e
					}
				}
				return all, nil
			},
			func(id string) (json.RawMessage, error) {
				if e := examples[id]; e != nil {
					return e, nil
				}
				return nil, noSuch(r)
			})
	}()
	send(w, name, b, err)
}

// shown is one file of a material.
func (s *Server) shown(ctx context.Context, look engine.Look, m exports.Material, name string, list func() ([]api.Document, error), get func(id string) (json.RawMessage, error)) ([]byte, error) {
	none := &api.Error{Status: 404, Code: "not-found", Message: "there is nothing called " + name}
	folder, rest, _ := strings.Cut(name, "/")
	switch {
	case name == "style/style.css":
		var css string
		err := s.engine.Ask(ctx, look, "css", &css, nil)
		return []byte(css), err
	case folder == "style":
		script, fonts, err := s.engine.Script(ctx, look)
		if name == "style/style.js" || err != nil {
			return []byte(script), err
		}
		if b, ok := fonts[strings.TrimPrefix(rest, "fonts/")]; ok {
			return b, nil
		}
		return nil, none
	}
	all, err := list()
	if err != nil {
		return nil, err
	}
	if name == "material.json" {
		_, fonts, err := s.engine.Script(ctx, look)
		if err != nil {
			return nil, err
		}
		m.Format, m.Scenes, m.Decks = exports.Format, map[string]exports.SceneEntry{}, map[string]exports.DeckEntry{}
		m.Style = exports.StyleEntry{Name: look.Style, Title: look.Style, Script: "style/style.js", Sheet: "style/style.css"}
		if len(fonts) > 0 {
			m.Style.Fonts = "style/fonts/fonts.css"
		}
		for _, d := range all {
			if exports.Drawn(d) {
				m.Scenes[d.ID] = exports.SceneEntry{File: "scenes/" + d.ID + ".json", Alt: d.About}
			} else if d.Kind == "deck" {
				m.Decks[d.ID] = exports.DeckEntry{File: "decks/" + d.ID + ".json", Title: d.About}
			}
		}
		return json.Marshal(m)
	}
	id, isJSON := strings.CutSuffix(rest, ".json")
	for _, d := range all {
		if !isJSON || d.ID != id || (folder != "scenes" || !exports.Drawn(d)) && (folder != "decks" || d.Kind != "deck") {
			continue
		}
		content, err := get(id)
		if err != nil || d.Kind != "deck" {
			return content, err
		}
		return exports.Quiet(content)
	}
	return nil, none
}
