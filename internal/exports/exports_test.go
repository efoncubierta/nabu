package exports

import (
	"fmt"
	"os"
	"strings"
	"testing"
)

// The player refuses a material of another format, so both have to change together.
func TestThePlayerReadsWhatIsWritten(t *testing.T) {
	b, err := os.ReadFile("../../packages/player/src/material.ts")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(b), fmt.Sprintf("export const FORMAT = %d;", Format)) {
		t.Errorf("materials are written in format %d, and the player reads another", Format)
	}
}
