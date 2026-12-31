package server

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/jpeg"
	"testing"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
)

// A photo that shows a piece of itself, and another one when tall, is taken with a kit too, whose own check looks at every field that names one of its drawings.
func TestAPieceOfAPhoto(t *testing.T) {
	if _, err := chrome.Find(""); err != nil {
		t.Skip("needs Google Chrome")
	}
	var b bytes.Buffer
	if err := jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, 80, 60)), nil); err != nil {
		t.Fatal(err)
	}
	_, c := start(t)
	scene := json.RawMessage(`{"nabu":1,"id":"rock","alt":"A rock","items":[{"id":"p","kind":"photo","name":"A rock","about":"Grey","at":[90,170],"size":[1100,495],"crop":[0,0.1,1,0.45],"source":"data:image/jpeg;base64,` + base64.StdEncoding.EncodeToString(b.Bytes()) + `","credit":"Photo: us"}],"steps":[{"name":"One"}],"tall":{"p":{"at":[60,240],"size":[600,450],"crop":[0,0,1,0.75]}}}`)
	for _, style := range []string{"clean", "clean,everyday"} {
		if a, err := c.Check(t.Context(), api.CheckRequest{Which: api.Which{Style: style, Scene: scene}}); err != nil || !a.OK {
			t.Errorf("%s: %+v %v", style, a, err)
		}
	}
}
