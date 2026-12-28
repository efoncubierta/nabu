package extend

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu"
)

func packed(files ...*tar.Header) []byte {
	var b bytes.Buffer
	z := gzip.NewWriter(&b)
	w := tar.NewWriter(z)
	for _, h := range files {
		text := h.Uname // where the test puts what is in the file
		h.Uname, h.Mode, h.Size = "", 0o777, int64(len(text))
		if h.Typeflag == tar.TypeSymlink {
			h.Size, text = 0, ""
		}
		w.WriteHeader(h)
		w.Write([]byte(text))
	}
	w.Close()
	z.Close()
	return b.Bytes()
}

// An extension is code, so what arrives has to be exactly what somebody looked at, and stay in its folder.
func TestExtensionsFromAnAddress(t *testing.T) {
	about := `{"nabu":3,"id":"a","title":"T","version":"1.2.0"}`
	file := func(name, text string) *tar.Header {
		return &tar.Header{Name: name, Uname: text, Typeflag: tar.TypeReg}
	}
	good := packed(file("a-1.2.0/extension.json", about), file("a-1.2.0/kits/x.json", "{}"))
	served, asked := good, 0
	web := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked++
		if r.URL.Path == "/away" {
			http.Redirect(w, r, "http://example.com/a.tgz", http.StatusFound)
			return
		}
		w.Write(served)
	}))
	defer web.Close()
	sum := func(b []byte) string { s := sha256.Sum256(b); return hex.EncodeToString(s[:]) }
	settings := func(e map[string]string) string {
		b, _ := json.Marshal(map[string]any{"extensions": []any{e}})
		f := filepath.Join(t.TempDir(), "nabu.json")
		os.WriteFile(f, b, 0o600)
		return f
	}
	entry := func(version, sum string) map[string]string {
		return map[string]string{"from": web.URL + "/a.tgz", "version": version, "sha256": sum}
	}

	f := settings(entry("1.2.0", sum(good)))
	if _, err := Load(f, nabu.Files); err == nil || !strings.Contains(err.Error(), "-fetch") || asked != 0 {
		t.Errorf("a server doesn't fetch by itself, and says how: %v, asked %d times", err, asked)
	}
	for range 2 { // the second time there is nothing to do
		if err := Fetch(t.Context(), f, web.Client()); err != nil {
			t.Fatal(err)
		}
	}
	if s, err := Load(f, nabu.Files); err != nil || s.Extensions[0].ID != "a" || asked != 1 {
		t.Errorf("once it is here: %v, asked %d times", err, asked)
	}

	for want, x := range map[string]struct {
		content []byte
		entry   map[string]string
	}{
		"not the one":         {packed(file("extension.json", about+" ")), entry("1.2.0", sum(good))},
		"sha256 is missing":   {good, entry("1.2.0", "")},
		"version is missing":  {good, entry("", sum(good))},
		"has version 1.2.0":   {good, entry("1.3.0", sum(good))},
		"https":               {good, map[string]string{"from": "http://127.0.0.1:1/a.tgz", "version": "1.2.0", "sha256": sum(good)}},
		"starts with https":   {good, map[string]string{"from": web.URL + "/away", "version": "1.2.0", "sha256": sum(good)}},
		"outside its folder":  {packed(file("extension.json", about), file("../../out", "x")), nil},
		"not an ordinary one": {packed(file("extension.json", about), &tar.Header{Name: "link", Linkname: "/etc/passwd", Typeflag: tar.TypeSymlink}), nil},
		"no extension.json":   {packed(file("a/x", "x"), file("b/extension.json", about)), nil},
		"tar.gz":              {[]byte("<html>"), nil},
	} {
		served = x.content
		if x.entry == nil {
			x.entry = entry("1.2.0", sum(x.content))
		}
		f := settings(x.entry)
		if err := Fetch(t.Context(), f, web.Client()); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("wanted %q, got %v", want, err)
		}
		if left, _ := filepath.Glob(filepath.Join(filepath.Dir(f), ".extensions", "*")); len(left) > 0 {
			t.Errorf("%s: it left %v", want, left)
		}
	}
}
