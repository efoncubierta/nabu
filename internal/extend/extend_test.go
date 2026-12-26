package extend

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu"
)

// What is wrong has to be known when the server starts, and not when somebody saves.
func TestWrongSettingsStopTheServer(t *testing.T) {
	make := func(id, more string, files ...string) string {
		dir := t.TempDir()
		os.WriteFile(filepath.Join(dir, "extension.json"), []byte(`{"nabu":1,"id":"`+id+`","title":"T","version":"1"`+more+`}`), 0o600)
		for _, f := range files {
			os.MkdirAll(filepath.Dir(filepath.Join(dir, f)), 0o700)
			os.WriteFile(filepath.Join(dir, f), []byte(`{"id":"software","title":"x","base":"clean"}`), 0o600)
		}
		return dir
	}
	const service = `,"service":"http://127.0.0.1:1"`
	for want, dirs := range map[string][]string{
		"no such file":                 {t.TempDir()},
		"twice":                        {make("a", ""), make("a", "")},
		"version 2":                    {strings.TrimSuffix(future(t), "/")},
		"needs a service":              {make("a", `,"hooks":[{"when":"before","on":"save"}]`)},
		"before or after":              {make("a", service+`,"hooks":[{"when":"during","on":"save"}]`)},
		"unknown field":                {make("a", `,"hoks":[]`)},
		`"replaces": ["kit/software"]`: {make("a", "", "kits/software.json")},
		`"replaces": ["export/video"]`: {make("a", service+`,"exports":[{"id":"video","title":"x"}]`)},
		"kind/scene":                   {make("a", service+`,"kinds":[{"id":"scene","title":"x"}]`)},
		"both a and b":                 {make("a", service+`,"exports":[{"id":"x","title":"x"}]`), make("b", service+`,"exports":[{"id":"x","title":"x"}]`)},
		"there is no kind":             {make("a", service+`,"exports":[{"id":"x","title":"x","of":["poem"]}]`)},
		"kinds/poem.json":              {make("a", service+`,"kinds":[{"id":"poem","title":"x"}]`)},
		"http or https":                {make("a", `,"service":"file:///etc/passwd"`)},
		"replaces kit/nothing":         {make("a", `,"replaces":["kit/nothing"]`)},
	} {
		var entries []map[string]string
		for _, d := range dirs {
			entries = append(entries, map[string]string{"from": d})
		}
		b, _ := json.Marshal(map[string]any{"extensions": entries})
		file := filepath.Join(t.TempDir(), "nabu.json")
		os.WriteFile(file, b, 0o600)
		if _, err := Load(file, nabu.Files); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("wanted %q, got %v", want, err)
		}
	}
	file := filepath.Join(t.TempDir(), "nabu.json")
	os.WriteFile(file, []byte(`{"extensions":[{"from":"`+make("a", service)+`","secret_env":"NOT_THERE_AT_ALL"}]}`), 0o600)
	if _, err := Load(file, nabu.Files); err == nil || !strings.Contains(err.Error(), "NOT_THERE_AT_ALL") {
		t.Errorf("a secret that is not there: %v", err)
	}
}

func future(t *testing.T) string {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "extension.json"), []byte(`{"nabu":2,"id":"a","title":"T","version":"1"}`), 0o600)
	return dir
}

func TestWhatADocumentUses(t *testing.T) {
	k := Kind{Uses: []string{"/blocks/*/scene", "/cover"}}
	if got := strings.Join(k.Needs([]byte(`{"cover":"a/b","blocks":[{"scene":"x"},{"no":1},{"scene":"x"},{"scene":"y"}]}`)), " "); got != "x y a/b" {
		t.Errorf("got %q", got)
	}
}
