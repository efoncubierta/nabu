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
		os.WriteFile(filepath.Join(dir, "extension.json"), []byte(`{"nabu":4,"id":"`+id+`","title":"T","version":"1"`+more+`}`), 0o600)
		for _, f := range files {
			os.MkdirAll(filepath.Dir(filepath.Join(dir, f)), 0o700)
			os.WriteFile(filepath.Join(dir, f), []byte(`{"id":"software","title":"x","base":"clean"}`), 0o600)
		}
		return dir
	}
	for want, dirs := range map[string][]string{
		"no such file":                  {t.TempDir()},
		"twice":                         {make("a", ""), make("a", "")},
		"version 1":                     {strings.TrimSuffix(past(t), "/")},
		"needs its code":                {make("a", `,"checks":["scene"]`)},
		"unknown field":                 {make("a", `,"chekcs":[]`)},
		`"replaces": ["kit/software"]`:  {make("a", "", "kits/software.json")},
		`"replaces": ["figures/maths"]`: {make("a", "", "figures/maths/set.json")},
		`"replaces": ["export/video"]`:  {make("a", `,"exports":[{"id":"video","title":"x"}]`, "extension.js")},
		"kind/scene":                    {make("a", `,"kinds":[{"id":"scene","title":"x"}]`, "extension.js")},
		"both a and b":                  {make("a", `,"exports":[{"id":"x","title":"x"}]`, "extension.js"), make("b", `,"exports":[{"id":"x","title":"x"}]`, "extension.js")},
		"there is no kind":              {make("a", `,"exports":[{"id":"x","title":"x","of":["poem"]}]`, "extension.js")},
		"kinds/poem.json":               {make("a", `,"kinds":[{"id":"poem","title":"x"}]`, "extension.js")},
		"replaces kit/nothing":          {make("a", `,"replaces":["kit/nothing"]`)},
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
}

func past(t *testing.T) string {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "extension.json"), []byte(`{"nabu":1,"id":"a","title":"T","version":"1","service":"http://127.0.0.1:1"}`), 0o600)
	return dir
}

func TestWhatADocumentUses(t *testing.T) {
	k := Kind{Uses: []string{"/blocks/*/scene", "/cover"}}
	if got := strings.Join(k.Needs([]byte(`{"cover":"a/b","blocks":[{"scene":"x"},{"no":1},{"scene":"x"},{"scene":"y"}]}`)), " "); got != "x y a/b" {
		t.Errorf("got %q", got)
	}
}
