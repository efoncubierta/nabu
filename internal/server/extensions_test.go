package server

import (
	"bufio"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/store"
)

// extended starts a server with these settings.
func extended(t *testing.T, settings any) *api.Client {
	b, _ := json.Marshal(settings)
	file := filepath.Join(t.TempDir(), "nabu.json")
	os.WriteFile(file, b, 0o600)
	set, err := extend.Load(file, nabu.Files)
	if err != nil {
		t.Fatal(err)
	}
	data := t.TempDir()
	db, err := store.Open(t.Context(), "", data)
	if err != nil {
		t.Fatal(err)
	}
	s := New(nabu.Files, t.TempDir(), data, db, token, "test", set)
	h := httptest.NewServer(s.Handler())
	t.Cleanup(func() { h.Close(); s.Close(); db.Close() })
	return &api.Client{Base: h.URL, Token: token}
}

// folder makes an extension.
func folder(t *testing.T, manifest map[string]any, files map[string]string) string {
	dir := t.TempDir()
	b, _ := json.Marshal(manifest)
	files["extension.json"] = string(b)
	for name, text := range files {
		os.MkdirAll(filepath.Dir(filepath.Join(dir, name)), 0o700)
		os.WriteFile(filepath.Join(dir, name), []byte(text), 0o600)
	}
	return dir
}

func codeOf(err error) string {
	var known *api.Error
	if errors.As(err, &known) {
		return known.Code
	}
	return ""
}

func waited(t *testing.T, c *api.Client, e api.Export, err error) api.Export {
	for err == nil && (e.Status == "waiting" || e.Status == "working") {
		time.Sleep(20 * time.Millisecond)
		e, err = c.Export(t.Context(), e.ID)
	}
	if err != nil || e.Status != "done" {
		t.Fatalf("the export: %+v %v", e, err)
	}
	return e
}

const small = `{"id":"hello","alt":" Two things. ","nodes":[{"id":"a","kind":"person","label":"You","about":"You."},{"id":"b","kind":"task","label":"It","about":"It."}],"edges":[{"id":"meet","from":"a","to":"b","kind":"flows"}],"steps":[{"name":"Meet","say":["You meet it."],"show":["a","b","meet"]}]}`

// The example is what others copy, so it runs here as it is.
func TestTheExampleExtension(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("needs Node")
	}
	run := exec.CommandContext(t.Context(), node, "../../extensions/example/server.mjs", "0")
	run.Env = append(os.Environ(), "HOUSE_RULES_SECRET=for the test")
	out, _ := run.StdoutPipe()
	if err := run.Start(); err != nil {
		t.Fatal(err)
	}
	defer run.Process.Kill()
	line, _ := bufio.NewReader(out).ReadString('\n')
	at := strings.TrimSpace(line[strings.LastIndex(line, " "):])
	example, _ := filepath.Abs("../../extensions/example")
	t.Setenv("HOUSE_RULES_SECRET", "for the test")
	c, ctx := extended(t, map[string]any{"extensions": []any{map[string]any{"from": example, "service": at, "secret_env": "HOUSE_RULES_SECRET", "options": map[string]int{"most": 1}}}}), t.Context()

	all, err := c.Extensions(ctx)
	if err != nil || len(all) != 1 || all[0].ID != "house-rules" || len(all[0].Kinds) != 1 || len(all[0].Exports) != 2 {
		t.Errorf("the list: %+v %v", all, err)
	}
	if _, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"}); err != nil {
		t.Fatal(err)
	}
	a, err := c.Save(ctx, "p", "hello", api.SaveRequest{Content: json.RawMessage(small)})
	if err != nil || !slices.ContainsFunc(a.Problems, func(p api.Problem) bool { return p.Code == "house-rules/too-many" }) {
		t.Fatalf("a rule after the check: %+v %v", a, err)
	}
	if d, _ := c.Document(ctx, "p", "hello", 0); !strings.Contains(string(d.Content), `"alt":"Two things."`) || d.Problems != len(a.Problems) {
		t.Errorf("a change before saving: %s", d.Content)
	}
	_, err = c.Save(ctx, "p", "hello", api.SaveRequest{Base: 1, Content: json.RawMessage(strings.Replace(small, "Two things.", "Lorem ipsum.", 1))})
	if codeOf(err) != "refused" || !strings.Contains(err.Error(), "real words") || !strings.Contains(err.Error(), "house-rules") {
		t.Errorf("a refusal: %v", err)
	}

	glossary := func(scene string) json.RawMessage {
		return json.RawMessage(`{"kind":"glossary","id":"words","title":"Words","words":[{"word":"It","means":"What you meet.","scene":"` + scene + `"}]}`)
	}
	if a, err = c.Save(ctx, "p", "words", api.SaveRequest{Content: glossary("nothing")}); err != nil || a.Kind != "glossary" || len(a.Problems) != 1 || a.Problems[0].Code != "house-rules/missing" {
		t.Fatalf("a document of a new kind: %+v %v", a, err)
	}
	if a, err = c.Save(ctx, "p", "words", api.SaveRequest{Base: 1, Content: glossary("hello")}); err != nil || !a.OK {
		t.Fatalf("a document of a new kind, put right: %+v %v", a, err)
	}
	if _, err = c.Save(ctx, "p", "broken", api.SaveRequest{Content: json.RawMessage(`{"kind":"glossary","id":"broken"}`)}); codeOf(err) != "cannot-draw" {
		t.Errorf("one that can't be kept: %v", err)
	}
	if _, err = c.Save(ctx, "p", "other", api.SaveRequest{Content: json.RawMessage(`{"kind":"poem","id":"other"}`)}); codeOf(err) != "cannot-draw" || !strings.Contains(string(must(json.Marshal(err))), "glossary") {
		t.Errorf("a kind nobody knows: %v", err)
	}
	if err = c.Remove(ctx, "p", "hello", 1); codeOf(err) != "in-use" {
		t.Errorf("a scene that a glossary shows can't go: %v", err)
	}
	if _, err = c.Render(ctx, api.RenderRequest{Which: api.Which{Project: "p", Document: "words"}, Format: "png", Theme: "light", Scale: 1}); codeOf(err) != "not-a-picture" {
		t.Errorf("a glossary is no picture: %v", err)
	}
	how, err := c.Style(ctx, "clean", "glossary", "")
	if err != nil || !strings.Contains(string(how), "Ten at most") || !strings.Contains(string(how), "Words we use") {
		t.Errorf("how to write one: %v", err)
	}
	if format, err := c.Schema(ctx, "clean", "glossary"); err != nil || !strings.Contains(string(format), "without the word itself") {
		t.Errorf("its format: %s %v", format, err)
	}

	e, err := c.StartExport(ctx, "p", api.ExportRequest{Kind: "captions", Documents: []string{"hello"}, Anyway: true})
	e = waited(t, c, e, err)
	if b, _ := c.File(ctx, e.ID, "hello.txt"); string(b) != "1. You meet it.\n" {
		t.Errorf("captions: %q", b)
	}
	if _, err = c.StartExport(ctx, "p", api.ExportRequest{Kind: "captions", Documents: []string{"words"}}); codeOf(err) != "bad-option" {
		t.Errorf("captions of a glossary: %v", err)
	}
	e, err = c.StartExport(ctx, "p", api.ExportRequest{Kind: "word-list", Documents: []string{"words"}, Anyway: true})
	e = waited(t, c, e, err)
	if b, _ := c.File(ctx, e.ID, "index.html"); !strings.Contains(string(b), `src="pictures/hello.light.png"`) || len(e.Files) != 3 {
		t.Errorf("a page with a picture of Nabu's: %s %+v", b, e.Files)
	}
	e, err = c.StartExport(ctx, "p", api.ExportRequest{Kind: "material", Anyway: true}) // everything that Nabu knows how to show
	if e = waited(t, c, e, err); slices.ContainsFunc(e.Files, func(f api.File) bool { return strings.Contains(f.Path, "words") }) {
		t.Errorf("a material has no glossary: %+v", e.Files)
	}

	run.Process.Kill()
	run.Wait()
	if _, err = c.Check(ctx, api.CheckRequest{Which: api.Which{Style: "clean", Scene: json.RawMessage(small)}}); codeOf(err) != "extension-failed" || !strings.Contains(err.Error(), "house-rules") {
		t.Errorf("a rule whose service is gone is not skipped: %v", err)
	}
	if _, err = c.Document(ctx, "p", "words", 0); err != nil {
		t.Errorf("the rest goes on: %v", err)
	}
}

func must[T any](v T, _ error) T { return v }

func TestExtensionsRunInOrderAndAreTold(t *testing.T) {
	var mu sync.Mutex
	var told []string
	service := func(name string) string {
		h := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var q struct {
				When, On string
				Revision int
				Content  map[string]any
			}
			json.NewDecoder(r.Body).Decode(&q)
			if q.When == "after" {
				mu.Lock()
				told = append(told, name+" "+q.On)
				mu.Unlock()
				w.WriteHeader(500) // nobody waits for it, so this changes nothing
				return
			}
			if q.On == "remove" {
				w.Write([]byte(`{"refuse":"it stays"}`))
				return
			}
			q.Content["alt"] = q.Content["alt"].(string) + " " + name
			json.NewEncoder(w).Encode(map[string]any{"content": q.Content})
		}))
		t.Cleanup(h.Close)
		return h.URL
	}
	entry := func(name string) any {
		hooks := []map[string]any{{"when": "before", "on": "save"}, {"when": "after", "on": "save"}, {"when": "before", "on": "remove"}}
		return map[string]any{"from": folder(t, map[string]any{"nabu": 1, "id": name, "title": name, "version": "1", "service": service(name), "hooks": hooks}, map[string]string{})}
	}
	c, ctx := extended(t, map[string]any{"extensions": []any{entry("one"), entry("two")}}), t.Context()
	c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean"})
	if _, err := c.Save(ctx, "p", "hello", api.SaveRequest{Content: json.RawMessage(small)}); err != nil {
		t.Fatal(err)
	}
	if d, _ := c.Document(ctx, "p", "hello", 0); d.About != " Two things.  one two" {
		t.Errorf("each sees what the one before it left: %q", d.About)
	}
	for end := time.Now().Add(3 * time.Second); time.Now().Before(end); time.Sleep(10 * time.Millisecond) {
		mu.Lock()
		n := len(told)
		mu.Unlock()
		if n == 2 {
			break
		}
	}
	mu.Lock()
	if !slices.Equal(told, []string{"one save", "two save"}) {
		t.Errorf("told: %v", told)
	}
	mu.Unlock()
	if err := c.Remove(ctx, "p", "hello", 1); codeOf(err) != "refused" {
		t.Errorf("it was removed: %v", err)
	}
	if err := c.RemoveProject(ctx, "p"); codeOf(err) != "refused" {
		t.Errorf("the project was removed: %v", err)
	}
}

func TestKitsAndStylesFromAnExtension(t *testing.T) {
	kit := strings.Replace(string(must(nabu.Files.ReadFile("kits/software.json"))), `"title": "Software"`, `"title": "Ours"`, 1)
	files := map[string]string{"kits/software.json": kit}
	for _, f := range []string{"pack.json", "tokens.json", "words.json", "src/kit.js", "src/art.js", "src/widths.js", "src/kit.css", "src/pieces.json", "guide.md"} {
		if b, err := nabu.Files.ReadFile("packs/clean/" + f); err == nil {
			files["packs/plain/"+f] = string(b)
		}
	}
	it := folder(t, map[string]any{"nabu": 1, "id": "ours", "title": "Ours", "version": "1", "replaces": []string{"kit/software"}}, files)
	c, ctx := extended(t, map[string]any{"extensions": []any{map[string]string{"from": it}}}), t.Context()
	kits, err := c.Kits(ctx)
	if i := slices.IndexFunc(kits, func(k api.Kit) bool { return k.ID == "software" }); err != nil || kits[i].Title != "Ours" {
		t.Errorf("its kit in place of ours: %+v %v", kits, err)
	}
	if p, err := c.PutProject(ctx, "p", api.ProjectRequest{Style: "plain,software"}); err != nil || p.Style != "plain,software@1" {
		t.Errorf("its style and its kit: %+v %v", p, err)
	}
}
