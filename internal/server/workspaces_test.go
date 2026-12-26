package server

import (
	"encoding/json"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// Whoever is in one workspace can't read, change, find out about or take away what is in another. The names are the same in both on purpose.
func TestAWorkspaceIsAClosedRoom(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	h, all := start(t)
	ctx := t.Context()
	in := func(id string) *api.Client { return &api.Client{Base: h.URL + "/workspaces/" + id, Token: token} }
	const first, other = "0b2f7c1e-8f43-4c55-9d5e-6d2f0c1a7b11", "f1"
	a, b := in(first), in(other)
	fill := func(c *api.Client, part string) {
		if _, err := c.SaveKit(ctx, "garden", api.SaveRequest{Content: plot(part)}); err != nil {
			t.Fatal(err)
		}
		if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean,garden", Title: part}); err != nil {
			t.Fatal(err)
		}
		if s, err := c.Save(ctx, "p", "bed", api.SaveRequest{Content: bed(part)}); err != nil || !s.OK {
			t.Fatalf("%+v %v", s, err)
		}
	}
	fill(a, "rose")
	for name, err := range map[string]error{
		"project": second(b.Project(ctx, "p")), "document": second(b.Document(ctx, "p", "bed", 0)), "revision": second(b.Document(ctx, "p", "bed", 1)), "revisions": second(b.Revisions(ctx, "p", "bed")),
		"kit": second(b.Kit(ctx, "garden", 0)), "kit revision": second(b.Kit(ctx, "garden", 1)), "kit revisions": second(b.KitRevisions(ctx, "garden")), "style": second(b.Style(ctx, "garden", "", "")), "style revision": second(b.Style(ctx, "clean,garden@1", "", "")),
		"check": second(b.Check(ctx, api.CheckRequest{Which: api.Which{Project: "p", Document: "bed"}})), "render": second(b.Render(ctx, api.RenderRequest{Which: api.Which{Project: "p", Document: "bed"}, Format: "png", Theme: "light", Scale: 1})),
		"export": second(b.StartExport(ctx, "p", api.ExportRequest{Kind: "material"})), "save": second(b.Save(ctx, "p", "bed", api.SaveRequest{Content: bed("rose"), Base: 1})),
		"remove": b.Remove(ctx, "p", "bed", 1), "remove project": b.RemoveProject(ctx, "p"), "remove kit": b.RemoveKit(ctx, "garden", 1),
		"from the default one": second(all.Project(ctx, "p")), "its kit from the default one": second(all.Kit(ctx, "garden", 0)),
	} {
		if c := code(err); c != "not-found" && c != "no-such-style" {
			t.Errorf("%s: %v", name, err)
		}
	}
	if p, err := b.Projects(ctx); err != nil || len(p) != 0 {
		t.Errorf("projects: %v %v", p, err)
	}
	if s, err := b.Styles(ctx); err != nil || slices.ContainsFunc(s, func(s api.Style) bool { return s.Name == "garden" }) {
		t.Errorf("styles: %v", err)
	}

	fill(b, "tulip") // the same names, and other things
	for c, want := range map[*api.Client]string{a: "rose", b: "tulip"} {
		if d, err := c.Document(ctx, "p", "bed", 0); err != nil || !strings.Contains(string(d.Content), want) || d.Revision != 1 {
			t.Errorf("%s: %s %v", want, d.Content, err)
		}
		if s, err := c.Check(ctx, api.CheckRequest{Which: api.Which{Project: "p", Document: "bed"}}); err != nil || !s.OK {
			t.Errorf("%s is drawn with its own kit: %+v %v", want, s, err)
		}
	}

	e, err := a.StartExport(ctx, "p", api.ExportRequest{Kind: "material"})
	e = waited(t, a, e, err)
	if _, err := b.Export(ctx, e.ID); code(err) != "not-found" {
		t.Errorf("an export: %v", err)
	}
	if _, err := b.File(ctx, e.ID, "material.json"); code(err) != "not-found" {
		t.Errorf("its files: %v", err)
	}
	if err := b.RemoveExport(ctx, e.ID); code(err) != "not-found" {
		t.Errorf("removing it: %v", err)
	}

	// The list and the end of a workspace are for whoever is outside.
	if w, err := all.Workspaces(ctx); err != nil || len(w) != 2 || w[0].ID != first || w[0].Projects != 1 || w[0].Kits != 1 {
		t.Errorf("the list: %+v %v", w, err)
	}
	if _, err := a.Workspaces(ctx); code(err) != "no-such-request" {
		t.Errorf("the list from inside: %v", err)
	}
	if err := a.RemoveWorkspace(ctx, other); code(err) != "no-such-request" {
		t.Errorf("the end of another, from inside: %v", err)
	}
	for _, bad := range []string{"Not-Good", "a%2Fb", "..", "%2e%2e", other + "/workspaces/" + first} {
		r, _ := http.NewRequest("GET", h.URL, nil)
		r.URL.Opaque = "/workspaces/" + bad + "/v1/projects"
		r.Header.Set("Authorization", "Bearer "+token)
		res, err := http.DefaultTransport.RoundTrip(r)
		if err != nil {
			t.Fatal(err)
		}
		if res.Body.Close(); res.StatusCode < 300 {
			t.Errorf("%s is a workspace: %d", bad, res.StatusCode)
		}
	}

	// An agent with the address of one has only that one.
	transport := &mcp.StreamableClientTransport{Endpoint: h.URL + "/workspaces/" + other + "/mcp", HTTPClient: &http.Client{Transport: withToken{}}, DisableStandaloneSSE: true}
	s, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil).Connect(ctx, transport, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	got, err := s.CallTool(ctx, &mcp.CallToolParams{Name: "read", Arguments: map[string]any{"project": "p", "document": "bed"}})
	if err != nil || !strings.Contains(got.Content[0].(*mcp.TextContent).Text, "tulip") {
		t.Errorf("MCP: %v %v", got, err)
	}

	if err := all.RemoveWorkspace(ctx, first); err != nil {
		t.Fatal(err)
	}
	if p, err := a.Projects(ctx); err != nil || len(p) != 0 {
		t.Errorf("it is still there: %v %v", p, err)
	}
	if _, err := a.Export(ctx, e.ID); code(err) != "not-found" {
		t.Errorf("its files are still there: %v", err)
	}
	if _, err := a.Kit(ctx, "garden", 1); code(err) != "not-found" {
		t.Errorf("its kit is still there: %v", err)
	}
	if d, err := b.Document(ctx, "p", "bed", 0); err != nil || !json.Valid(d.Content) {
		t.Errorf("the other one went too: %v", err)
	}
}
