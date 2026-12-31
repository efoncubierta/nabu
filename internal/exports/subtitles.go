package exports

import (
	"fmt"
	"html"
	"math"
	"strings"
)

// subtitle is something to read from one second to another.
type subtitle struct {
	From, To float64
	Text     string
}

// subtitles writes them as WebVTT, for a video that goes from one second to another.
func subtitles(all []subtitle, from, to float64) []byte {
	var out strings.Builder
	out.WriteString("WEBVTT\n")
	clock := func(sec float64) string {
		ms := int(math.Round(sec * 1000))
		return fmt.Sprintf("%02d:%02d:%02d.%03d", ms/3600000, ms/60000%60, ms/1000%60, ms%1000)
	}
	for _, s := range all {
		if a, z := max(s.From, from), min(s.To, to); z-a > .05 {
			fmt.Fprintf(&out, "\n%s --> %s\n%s\n", clock(a-from), clock(z-from), html.EscapeString(s.Text))
		}
	}
	return []byte(out.String())
}
