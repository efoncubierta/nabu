package main

import (
	"crypto/sha256"
	"net/url"
	"os"
	"path/filepath"
	"testing"

	browser "github.com/efoncubierta/nabu/internal/chrome"
	films "github.com/efoncubierta/nabu/internal/video"
)

// Frames must depend only on their time, not on which tab drew them or what it drew before.
func TestFramesAreRepeatable(t *testing.T) {
	if _, err := browser.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	pages := map[string]string{"2D": "../../dist/little-science/site/stage.html", "WebGL": "proof/webgl.html"}
	for name, page := range pages {
		t.Run(name, func(t *testing.T) {
			path, _ := filepath.Abs(page)
			if _, err := os.Stat(path); err != nil {
				t.Skip("needs nabu build")
			}
			address := url.URL{Scheme: "file", Path: path, RawQuery: "scene=water/the-water-cycle"}
			sum := func(tabs int) [32]byte {
				chrome, err := browser.Start("")
				if err != nil {
					t.Fatal(err)
				}
				defer chrome.Close()
				painters := make([]films.Painter, tabs)
				for i := range painters {
					if painters[i], err = chrome.Open(t.Context(), address.String(), browser.Size{Width: 1280, Height: 720, Scale: 1.5}); err != nil {
						t.Fatal(err)
					}
				}
				times, _ := films.Times(17, 17.4, 60)
				all := sha256.New()
				if err := films.Render(t.Context(), times, painters, func(_ int, png []byte) error { all.Write(png); return nil }); err != nil {
					t.Fatal(err)
				}
				return [32]byte(all.Sum(nil))
			}
			if sum(1) != sum(3) {
				t.Error("one tab and three tabs drew different frames")
			}
		})
	}
}
