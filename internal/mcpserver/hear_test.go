package mcpserver

import (
	"os"
	"path/filepath"
	"testing"
)

// An agent names the files, so they are read from the folder and from nowhere else.
func TestSoundsComeFromTheFolder(t *testing.T) {
	out := t.TempDir()
	in := filepath.Join(out, "in")
	os.MkdirAll(filepath.Join(in, "voice"), 0o755)
	os.WriteFile(filepath.Join(out, "secret.mp3"), []byte("no"), 0o600)
	os.WriteFile(filepath.Join(in, "voice", "one.mp3"), []byte("yes"), 0o600)
	os.Symlink(filepath.Join(out, "secret.mp3"), filepath.Join(in, "link.mp3"))
	if got, err := hear(in, []soundInput{{1, "voice/one.mp3"}}); err != nil || len(got) != 1 || string(got[0].Data) != "yes" || got[0].Step != 1 {
		t.Errorf("%v %v", got, err)
	}
	for _, name := range []string{"../secret.mp3", filepath.Join(out, "secret.mp3"), "link.mp3", "voice", "none.mp3", ""} {
		if got, err := hear(in, []soundInput{{1, name}}); err == nil {
			t.Errorf("%q was read: %v", name, got)
		}
	}
	if _, err := hear("", []soundInput{{1, "voice/one.mp3"}}); err == nil {
		t.Error("read without a folder")
	}
}
