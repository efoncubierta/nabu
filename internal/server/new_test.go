package server

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/efoncubierta/nabu/internal/cli"
)

// What somebody does in their first minute.
func TestTheFirstMinute(t *testing.T) {
	h, _ := start(t)
	t.Setenv("NABU_URL", h.URL)
	t.Setenv("NABU_TOKEN", token)
	run := func(args ...string) (string, int) {
		var said bytes.Buffer
		code := cli.Run(t.Context(), "test", args, strings.NewReader(""), &said, &said)
		return said.String(), code
	}
	folder := filepath.Join(t.TempDir(), "my-talk")
	if said, code := run("new", folder); code != 0 || !strings.Contains(said, "nabu make video talk.json") {
		t.Fatal(said)
	}
	if said, code := run("new", folder); code != 2 || !strings.Contains(said, "already") {
		t.Errorf("it wrote over what there was: %s", said)
	}
	talk := filepath.Join(folder, "talk.json")

	// Without a browser and ffmpeg it says so at once, both, and how to get them.
	t.Run("nothing installed", func(t *testing.T) {
		t.Setenv("NABU_CHROME", "/there/is/none")
		t.Setenv("PATH", t.TempDir())
		for _, args := range [][]string{{"new", filepath.Join(t.TempDir(), "x")}, {"make", "video", talk}} {
			if said, _ := run(args...); !strings.Contains(said, "/there/is/none") || !strings.Contains(said, "ffmpeg is missing") {
				t.Errorf("%v: %s", args, said)
			}
		}
	})
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs a browser")
	}
	for _, args := range [][]string{{"check", talk}, {"check", filepath.Join(folder, "scenes", "how-an-idea-travels.json")}, {"make", "slides", talk, "-o", folder}} {
		if said, code := run(args...); code != 0 {
			t.Errorf("%v: %s", args, said)
		}
	}
	if _, err := os.Stat(filepath.Join(folder, "talk.html")); err != nil {
		t.Error(err)
	}

	// The talk that the first page shows can be copied, and works.
	page, err := os.ReadFile("../../README.md")
	if err != nil {
		t.Fatal(err)
	}
	_, written, _ := strings.Cut(string(page), "```json\n")
	written, _, _ = strings.Cut(written, "```")
	os.WriteFile(filepath.Join(folder, "read.json"), []byte(written), 0o600)
	if said, code := run("check", filepath.Join(folder, "read.json")); code != 0 {
		t.Errorf("the talk of the README: %s", said)
	}

	// A file that is in no project says what to do.
	alone := filepath.Join(t.TempDir(), "talk.json")
	b, _ := os.ReadFile(talk)
	os.WriteFile(alone, b, 0o600)
	if said, code := run("check", alone); code != 2 || !strings.Contains(said, "-style clean") || !strings.Contains(said, "nabu new") {
		t.Errorf("without a style: %s", said)
	}
}
