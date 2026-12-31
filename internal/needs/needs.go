// Package needs says how to get what Nabu uses and doesn't bring: a browser, which draws, and ffmpeg, which makes the videos.
package needs

import (
	"bufio"
	"os"
	"os/exec"
	"runtime"
	"slices"
	"strings"
)

// The two that there are.
const (
	Browser = "browser"
	FFmpeg  = "ffmpeg"
)

// How is one line: what is missing, and how to get it on this computer.
func How(what string) string {
	b, _ := os.ReadFile("/etc/os-release")
	return how(what, runtime.GOOS, release(string(b)))
}

func how(what, system string, like []string) string {
	is := func(names ...string) bool {
		return slices.ContainsFunc(names, func(n string) bool { return slices.Contains(like, n) })
	}
	if what == FFmpeg {
		get := "install it from https://ffmpeg.org"
		switch {
		case system == "darwin":
			get = "brew install ffmpeg"
		case is("debian", "ubuntu"):
			get = "sudo apt install ffmpeg"
		case is("fedora"):
			get = "sudo dnf install ffmpeg-free"
		case is("arch"):
			get = "sudo pacman -S ffmpeg"
		case is("alpine"):
			get = "sudo apk add ffmpeg"
		}
		return "ffmpeg is missing, which makes the videos. To get it: " + get
	}
	get := "install Google Chrome from https://www.google.com/chrome"
	switch {
	case system == "darwin":
		get = "brew install --cask google-chrome, or https://www.google.com/chrome"
	case is("ubuntu"): // its chromium is a snap, which can't read the files that others make
		deb := "google-chrome-stable_current_" + runtime.GOARCH + ".deb"
		get = "curl -LO https://dl.google.com/linux/direct/" + deb + " && sudo apt install ./" + deb
	case is("debian"):
		get = "sudo apt install chromium"
	case is("fedora"):
		get = "sudo dnf install chromium"
	case is("arch"):
		get = "sudo pacman -S chromium"
	case is("alpine"):
		get = "sudo apk add chromium"
	}
	return "a browser is missing, which draws: Google Chrome, Chromium, Edge or Brave. To get one: " + get + ". If there is one somewhere else, NABU_CHROME says where"
}

// release gives the names of a Linux in its file os-release: its own, and those that it is like.
func release(text string) (out []string) {
	for s := bufio.NewScanner(strings.NewReader(text)); s.Scan(); {
		if name, is, _ := strings.Cut(s.Text(), "="); name == "ID" || name == "ID_LIKE" {
			out = append(out, strings.Fields(strings.Trim(is, `"`))...)
		}
	}
	return out
}

// Missing says how to get ffmpeg if it isn't there, or nothing.
func Missing() string {
	if _, err := exec.LookPath("ffmpeg"); err == nil {
		return ""
	}
	return How(FFmpeg)
}
