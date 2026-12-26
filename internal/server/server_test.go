package server

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
	"github.com/efoncubierta/nabu/internal/exports"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/store"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const token = "test"

func start(t *testing.T) (*httptest.Server, *api.Client) {
	data := t.TempDir()
	db, err := store.Open(t.Context(), "", data)
	if err != nil {
		t.Fatal(err)
	}
	s := New(nabu.Files, t.TempDir(), data, db, storage(t), token, "test", extend.New())
	h := httptest.NewServer(s.Handler())
	t.Cleanup(func() { h.Close(); s.Close(); db.Close() })
	return h, &api.Client{Base: h.URL, Token: token}
}

func example(t *testing.T, kind string) json.RawMessage {
	b, err := nabu.Files.ReadFile("packs/sketchbook/examples/" + kind + ".json")
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestOpenAPIDescribesEveryRoute(t *testing.T) {
	var spec struct{ Paths map[string]map[string]any }
	if err := json.Unmarshal(api.Spec, &spec); err != nil {
		t.Fatal(err)
	}
	var said, real []string
	for path, methods := range spec.Paths {
		for m := range methods {
			said = append(said, strings.ToUpper(m)+" "+path)
		}
	}
	for route := range New(nabu.Files, "", "", nil, nil, token, "", extend.New()).Routes() {
		real = append(real, strings.ReplaceAll(route, "...", ""))
	}
	slices.Sort(said)
	slices.Sort(real)
	if !slices.Equal(said, real) {
		t.Errorf("openapi.json has %v\nthe server has %v", said, real)
	}
}

func TestOnlyTheOwnerGetsIn(t *testing.T) {
	h, _ := start(t)
	for name, c := range map[string]struct {
		change func(*http.Request)
		want   int
	}{
		"the owner":       {func(*http.Request) {}, 200},
		"alive, no token": {func(r *http.Request) { r.URL.Path = "/healthz"; r.Header.Del("Authorization") }, 200},
		"no token":        {func(r *http.Request) { r.Header.Del("Authorization") }, 401},
		"a wrong token":   {func(r *http.Request) { r.Header.Set("Authorization", "Bearer tes") }, 401},
		"a web page":      {func(r *http.Request) { r.Header.Set("Origin", "https://example.com") }, 403},
		"another name":    {func(r *http.Request) { r.Host = "example.com" }, 403},
		"MCP, no token":   {func(r *http.Request) { r.URL.Path = "/mcp"; r.Header.Del("Authorization") }, 401},
		"not part of it":  {func(r *http.Request) { r.URL.Path = "/etc/passwd" }, 404},
	} {
		r, _ := http.NewRequest("GET", h.URL+"/v1/health", nil)
		r.Header.Set("Authorization", "Bearer "+token)
		c.change(r)
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != c.want {
			t.Errorf("%s: %d, not %d", name, res.StatusCode, c.want)
		}
	}
}

// The same scene through the API, the command line and MCP.
func TestOneSceneThroughEveryDoor(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, c := start(t)
	ctx := t.Context()
	broken := json.RawMessage(strings.Replace(string(example(t, "scene")), `"kind": "sun"`, `"kind": "son"`, 1))
	if string(broken) == string(example(t, "scene")) {
		broken = json.RawMessage(strings.Replace(string(broken), `"kind":"sun"`, `"kind":"son"`, 1))
	}

	t.Run("API", func(t *testing.T) {
		for _, kind := range []string{"scene", "board", "deck"} {
			a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "sketchbook", Scene: example(t, kind)}})
			if err != nil || !a.OK {
				t.Errorf("%s: %v %v", kind, a.Problems, err)
			}
		}
		a, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "sketchbook", Scene: broken}})
		if err != nil || a.OK || a.Problems[0].Path != "/nodes/0/kind" {
			t.Errorf("got %+v %v", a, err)
		}
		var known *api.Error
		if _, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Style: "sketchbook", Scene: broken}, Format: "svg", Theme: "light", Scale: 1}); !errors.As(err, &known) || known.Status != 422 || len(known.Problems) != 1 {
			t.Errorf("a broken scene was drawn: %v", err)
		}
		o, err := c.Render(ctx, api.RenderRequest{Which: api.Which{Style: "sketchbook", Scene: example(t, "scene")}, Format: "outline", Theme: "light", Scale: 1})
		if err != nil || !strings.Contains(string(o.Outline), `"arrived":["cloud","up"]`) {
			t.Errorf("outline: %s %v", o.Outline, err)
		}
	})

	t.Run("CLI", func(t *testing.T) {
		t.Setenv("NABU_URL", h.URL)
		t.Setenv("NABU_TOKEN", token)
		file := filepath.Join(t.TempDir(), "scene.json")
		run := func(scene []byte, args ...string) (int, string, string) {
			os.WriteFile(file, scene, 0o644)
			var out, errs bytes.Buffer
			code := cli.Run(ctx, "test", append(args, "-style", "sketchbook"), bytes.NewReader(scene), &out, &errs)
			return code, out.String(), errs.String()
		}
		if code, out, errs := run(example(t, "scene"), "check", file); code != 0 {
			t.Error(code, out, errs)
		}
		if code, out, _ := run(broken, "check", "-"); code != 1 || !strings.Contains(out, "did you mean sun?") {
			t.Error(code, out)
		}
		if code, _, _ := run([]byte("{"), "check", file); code != 2 {
			t.Error("not JSON:", code)
		}
	})

	t.Run("MCP", func(t *testing.T) {
		transport := &mcp.StreamableClientTransport{Endpoint: h.URL + "/mcp", HTTPClient: &http.Client{Transport: withToken{}}, DisableStandaloneSSE: true}
		s, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil).Connect(ctx, transport, nil)
		if err != nil {
			t.Fatal(err)
		}
		defer s.Close()
		var doc map[string]any
		json.Unmarshal(broken, &doc)
		a, err := s.CallTool(ctx, &mcp.CallToolParams{Name: "check", Arguments: map[string]any{"style": "sketchbook", "scene": doc}})
		if err != nil || !strings.Contains(a.Content[0].(*mcp.TextContent).Text, "/nodes/0/kind") {
			t.Errorf("%v %v", a, err)
		}
		if a, err := s.CallTool(ctx, &mcp.CallToolParams{Name: "render", Arguments: map[string]any{"style": "sketchbook", "scene": doc}}); err != nil || !a.IsError {
			t.Errorf("a mistake in the scene should be an answer the agent can read: %v %v", a, err)
		}
	})
}

type withToken struct{}

func (withToken) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(context.Background())
	r.Header.Set("Authorization", "Bearer "+token)
	return http.DefaultTransport.RoundTrip(r)
}

// The command must never pull in the engine, Chrome or the build tools. It is what everybody installs.
func TestTheCommandStaysLight(t *testing.T) {
	out, err := exec.Command("go", "list", "-deps", "../../cmd/nabu").Output()
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range strings.Fields(string(out)) {
		if p == "github.com/efoncubierta/nabu" || strings.Contains(p, "esbuild") || strings.HasSuffix(p, "/internal/engine") || strings.HasSuffix(p, "/internal/chrome") || strings.HasSuffix(p, "/internal/server") || strings.HasSuffix(p, "/internal/store") || strings.Contains(p, "sqlite") || strings.Contains(p, "pgx") {
			t.Errorf("cmd/nabu depends on %s", p)
		}
	}
}

// The engine and the exports answer complete requests, so they know nothing of what is saved.
func TestTheEngineKnowsNoWorkspaces(t *testing.T) {
	out, err := exec.Command("go", "list", "-deps", "../engine", "../exports").Output()
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(out), "nabu/internal/store") {
		t.Error("the engine depends on the store")
	}
}

// storage is where a server of a test puts its finished files.
func storage(t *testing.T) *exports.Files {
	t.Helper()
	f, err := exports.OpenFiles(t.Context(), "", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { f.Close() })
	return f
}
