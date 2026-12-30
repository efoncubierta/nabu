package server

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// An agent reads a deck without the letters of its pictures. Whatever it does next, each picture is the one it read.
func TestAnAgentNeverLosesAPicture(t *testing.T) {
	h, c := start(t)
	ctx := t.Context()
	if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"}); err != nil {
		t.Fatal(err)
	}
	const dot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
	other := strings.Replace(dot, "iVBORw0KGgo", "iVBORw0KGgp", 1)
	deck := func(id, data string) json.RawMessage {
		return json.RawMessage(`{"nabu":1,"id":"` + id + `","title":"Talk","pictures":{"it":{"data":"` + data + `","w":1,"h":1,"alt":"A dot","own":true}},"slides":[{"layout":"picture","picture":"it"}]}`)
	}
	for base, data := range []string{dot, other} {
		if _, err := c.Save(ctx, "p", "talk", api.SaveRequest{Content: deck("talk", data), Base: base}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := c.Save(ctx, "p", "copy", api.SaveRequest{Content: deck("copy", other)}); err != nil {
		t.Fatal(err)
	}
	s, err := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil).Connect(ctx, &mcp.StreamableClientTransport{Endpoint: h.URL + "/mcp", HTTPClient: &http.Client{Transport: withToken{}}, DisableStandaloneSSE: true}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	call := func(name string, args map[string]any) (string, bool) {
		a, err := s.CallTool(ctx, &mcp.CallToolParams{Name: name, Arguments: args})
		if err != nil || len(a.Content) == 0 {
			t.Fatal(name, err)
		}
		text, _ := a.Content[0].(*mcp.TextContent)
		if text == nil {
			return "", !a.IsError
		}
		return text.Text, !a.IsError
	}
	said, ok := call("read", map[string]any{"project": "p", "document": "talk", "revision": 1})
	var old struct{ Content map[string]any }
	if err := json.Unmarshal([]byte(said), &old); !ok || err != nil || strings.Contains(said, "base64") {
		t.Fatal(said, err)
	}
	if said, ok := call("check", map[string]any{"project": "p", "scene": old.Content}); !ok || !strings.Contains(said, `"ok":true`) {
		t.Errorf("check: %s", said)
	}
	if said, ok := call("render", map[string]any{"project": "p", "scene": old.Content, "format": "outline"}); !ok {
		t.Errorf("render: %s", said)
	}
	holds := func(id, data string) {
		t.Helper()
		if d, err := c.Document(ctx, "p", id, 0); err != nil || !strings.Contains(string(d.Content), data) {
			t.Errorf("%s has another picture: %.300s %v", id, d.Content, err)
		}
	}
	if said, ok := call("write", map[string]any{"project": "p", "document": "talk", "content": old.Content, "base": 2}); !ok {
		t.Fatal(said)
	}
	holds("talk", dot)
	old.Content["id"] = "copy"
	if said, ok := call("write", map[string]any{"project": "p", "document": "copy", "content": old.Content, "base": 1}); !ok {
		t.Fatal(said)
	}
	holds("copy", dot)
	picture := old.Content["pictures"].(map[string]any)["it"]
	if said, ok := call("write", map[string]any{"project": "p", "document": "copy", "patch": []any{map[string]any{"op": "add", "path": "/pictures/again", "value": picture}}, "base": 2}); !ok {
		t.Fatal(said)
	}
	if d, err := c.Document(ctx, "p", "copy", 0); err != nil || strings.Count(string(d.Content), dot) != 2 {
		t.Errorf("a patch: %.500s %v", d.Content, err)
	}
	// Nobody's files are read over the network.
	if said, ok := call("write", map[string]any{"project": "p", "document": "copy", "patch": []any{map[string]any{"op": "add", "path": "/pictures/file", "value": map[string]any{"file": "pictures_test.go", "alt": "x"}}}, "base": 3}); ok || !strings.Contains(said, "not known in which folder") {
		t.Errorf("a file: %s", said)
	}
}
