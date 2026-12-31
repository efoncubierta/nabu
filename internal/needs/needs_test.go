package needs

import (
	"strings"
	"testing"
)

func TestHowToGetWhatIsMissing(t *testing.T) {
	for _, c := range []struct{ what, system, release, says string }{
		{Browser, "darwin", "", "brew install --cask google-chrome"},
		{Browser, "linux", "ID=debian\n", "sudo apt install chromium"},
		{Browser, "linux", "ID=ubuntu\nID_LIKE=debian\n", "apt install ./google-chrome-stable_current_"},
		{Browser, "linux", "ID=linuxmint\nID_LIKE=\"ubuntu debian\"\n", "apt install ./google-chrome-stable_current_"},
		{Browser, "linux", "ID=other\n", "https://www.google.com/chrome"},
		{FFmpeg, "darwin", "", "brew install ffmpeg"},
		{FFmpeg, "linux", "NAME=\"Pop\"\nID=pop\nID_LIKE=\"ubuntu debian\"\n", "sudo apt install ffmpeg"},
		{FFmpeg, "linux", "ID=fedora", "ffmpeg-free"},
		{FFmpeg, "linux", "", "https://ffmpeg.org"},
	} {
		if got := how(c.what, c.system, release(c.release)); !strings.Contains(got, c.says) || strings.Contains(got, "\n") {
			t.Errorf("%s on %s %q: %s", c.what, c.system, c.release, got)
		}
	}
}
