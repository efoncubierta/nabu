package server

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/extend"
)

// The catalogue sees every workspace, so its key has to open that and nothing else, and it can only look.
func TestWhatTheKeyOfTheCatalogueOpens(t *testing.T) {
	h, _ := start(t)
	jar, _ := cookiejar.New(nil)
	in, out := &http.Client{Jar: jar}, &http.Client{}
	raw := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	ask := func(c *http.Client, method, path string, headers ...string) (*http.Response, string) {
		r, _ := http.NewRequestWithContext(t.Context(), method, h.URL+path, strings.NewReader("{}"))
		for i := 0; i < len(headers); i += 2 {
			if headers[i] == "Host" {
				r.Host = headers[i+1]
			}
			r.Header.Set(headers[i], headers[i+1])
		}
		a, err := c.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		defer a.Body.Close()
		b, _ := io.ReadAll(a.Body)
		return a, string(b)
	}
	soon := time.Now().Add(time.Minute)
	key, late := api.CatalogueKey(token, soon), api.CatalogueKey(token, time.Now().Add(-time.Minute))
	if strings.Contains(key, token) || key == api.CatalogueKey("other", soon) {
		t.Error("the key tells the token, or is always the same")
	}
	_, seal, _ := strings.Cut(late, ".")
	later, _, _ := strings.Cut(key, ".")
	for _, path := range []string{"/catalogue/", "/catalogue/?key=wrong", "/catalogue/?key=" + token, "/catalogue/?key=" + late, "/catalogue/?key=" + later + "." + seal, "/catalogue/api/v1/workspaces"} {
		if a, b := ask(raw, "GET", path); a.StatusCode != 401 || !strings.Contains(b, "nabu catalogue") {
			t.Errorf("%s without the key: %d %s", path, a.StatusCode, b)
		}
	}
	a, page := ask(in, "GET", "/catalogue/?key="+key)
	if a.StatusCode != 200 || a.Request.URL.RawQuery != "" || !strings.Contains(a.Header.Get("Content-Security-Policy"), "default-src 'none'") {
		t.Fatalf("with the key: %d at %s, %v", a.StatusCode, a.Request.URL, a.Header)
	}
	if strings.Contains(page, key) {
		t.Error("the page has the key in it")
	}
	at, _ := url.Parse(h.URL + "/catalogue/")
	if c := jar.Cookies(at); len(c) != 1 {
		t.Errorf("cookies: %v", c)
	}
	if a, _ := ask(raw, "GET", "/catalogue/?key="+key); len(a.Cookies()) != 1 || !a.Cookies()[0].HttpOnly || a.Cookies()[0].SameSite != http.SameSiteLaxMode || a.Cookies()[0].Path != "/catalogue/" {
		t.Errorf("the cookie: %v", a.Header)
	}

	if a, b := ask(in, "GET", "/catalogue/api/v1/workspaces"); a.StatusCode != 200 {
		t.Errorf("the workspaces: %d %s", a.StatusCode, b)
	}
	for _, x := range [][]string{{"PUT", "/catalogue/api/v1/projects/p"}, {"DELETE", "/catalogue/api/v1/workspaces/default"}, {"POST", "/catalogue/api/v1/check"}, {"POST", "/catalogue/api/mcp"}, {"GET", "/catalogue/api/mcp"}, {"GET", "/catalogue/api/workspaces/a/mcp"}, {"GET", "/catalogue/api/v1/exports/x"}} {
		if a, b := ask(in, x[0], x[1]); a.StatusCode != 405 && !strings.Contains(b, "no-such-request") {
			t.Errorf("%v: it can do more than look: %d %s", x, a.StatusCode, b)
		}
	}
	value := jar.Cookies(at)[0].String()
	if a, _ := ask(out, "GET", "/v1/projects", "Cookie", value); a.StatusCode != 401 {
		t.Errorf("the key opens the API: %d", a.StatusCode)
	}
	if a, _ := ask(out, "GET", "/v1/projects", "Authorization", "Bearer "+key); a.StatusCode != 401 {
		t.Errorf("the key is a token: %d", a.StatusCode)
	}
	if a, _ := ask(in, "GET", "/catalogue/api/v1/workspaces", "Origin", "https://example.com"); a.StatusCode != 403 {
		t.Errorf("from another page: %d", a.StatusCode)
	}
	for _, site := range []string{"cross-site", "same-site"} { // another port of this computer is the same site
		if a, _ := ask(in, "GET", "/catalogue/api/v1/workspaces", "Sec-Fetch-Site", site); a.StatusCode != 403 {
			t.Errorf("%s: %d", site, a.StatusCode)
		}
	}
	if a, _ := ask(in, "GET", "/catalogue/api/v1/workspaces", "Origin", h.URL); a.StatusCode != 200 {
		t.Errorf("from its own page: %d", a.StatusCode)
	}
	if a, _ := ask(out, "GET", "/catalogue/?key="+key, "Host", "example.com"); a.StatusCode != 403 {
		t.Errorf("under another name: %d", a.StatusCode)
	}
	if a, _ := ask(out, "GET", "/workspaces/a/catalogue/?key="+key, "Authorization", "Bearer "+token); a.StatusCode != 404 {
		t.Errorf("the address of one workspace has it too: %d", a.StatusCode)
	}

	s := New(nabu.Files, t.TempDir(), t.TempDir(), nil, storage(t), token, "test", extend.New())
	defer s.Close()
	s.Catalogue = false
	h.Config.Handler = s.Handler()
	if a, _ := ask(out, "GET", "/catalogue/?key="+key, "Authorization", "Bearer "+token); a.StatusCode != 404 {
		t.Errorf("turned off: %d", a.StatusCode)
	}
}

// In a real browser: from the workspaces to a scene, and to a part of a kit.
func TestMovingAroundTheCatalogue(t *testing.T) {
	b, err := chrome.Start("")
	if err != nil {
		t.Skip(err)
	}
	defer b.Close()
	h, all := start(t)
	ctx := t.Context()
	for id, part := range map[string]string{"first": "rose", "second": "tulip"} { // the same names, and other things
		c := &api.Client{Base: h.URL + "/workspaces/" + id, Token: token}
		_, e1 := c.SaveKit(ctx, "garden", api.SaveRequest{Content: plot(part)})
		_, e2 := c.PutProject(ctx, "p", api.ProjectRequest{Style: "clean,garden", Title: "The " + part})
		_, e3 := c.Save(ctx, "p", "bed", api.SaveRequest{Content: bed(part)})
		_, e4 := c.Save(ctx, "p", "talk", api.SaveRequest{Content: json.RawMessage(`{"id":"talk","title":"A talk","slides":[{"layout":"close","title":"The end","notes":"ONLY FOR ME"}]}`)})
		for _, err := range []error{e1, e2, e3, e4} {
			if err != nil {
				t.Fatal(err)
			}
		}
	}
	tab, err := b.Blank(ctx, h.URL+"/catalogue/?key="+api.CatalogueKey(token, time.Now().Add(time.Minute)), chrome.Size{Width: 1280, Height: 800, Scale: 1})
	if err != nil {
		t.Fatal(err)
	}
	const main = `document.querySelector('main')`
	see := func(where, js string) {
		t.Helper()
		if where != "" {
			if err := tab.Eval(ctx, `location.hash = `+string(must(json.Marshal(where)))+`; true`, nil); err != nil {
				t.Fatal(err)
			}
		}
		c, cancel := context.WithTimeout(ctx, 6*time.Second)
		defer cancel()
		tab.Until(c, main+`.childElementCount > 1 && !`+main+`.hasAttribute('aria-busy')`)
		tab.Picture(c, chrome.Size{Width: 1280, Height: 800, Scale: 1}) // nothing comes into view in a page that is hidden, until somebody takes a picture
		if err := tab.Until(c, js); err != nil {
			var now string
			tab.Eval(ctx, `document.body.innerText`, &now)
			t.Fatalf("%s: never %s. There is:\n%s", where, js, now)
		}
	}
	see("", main+`?.innerText.includes('first') && `+main+`.innerText.includes('second')`)
	see("#/first", main+`.innerText.includes('The rose') && !`+main+`.innerText.includes('tulip')`)
	see("#/second/project/p", main+`.innerText.includes('The tulip') && [...document.querySelectorAll('.still')].some(x => x.shadowRoot?.querySelector('svg'))`)
	see("#/second/project/p/bed", `!!document.querySelector('nabu-scene')?.shadowRoot.querySelector('.film svg')`)
	see("#/second/project/p/talk", `!!document.querySelector('nabu-slides')?.shadowRoot.querySelector('svg')`)
	see("#/second/kits/garden", main+`.innerText.toLowerCase().includes('tulip')`)
	see("#/second/kits/software", main+`.innerText.includes('Queue')`)
	see("", `document.querySelectorAll('.tools select').length === 2`) // the style and the language
	var notes bool
	if err := tab.Eval(ctx, `fetch('shown/second/project/p/decks/talk.json').then(r => r.text()).then(x => x.includes('ONLY FOR ME') || !x.includes('The end'))`, &notes); err != nil || notes {
		t.Errorf("the notes of a speaker are shown: %v", err)
	}
	if w, err := all.Workspaces(ctx); err != nil || len(w) != 2 {
		t.Errorf("looking made something: %v %v", w, err)
	}
}
