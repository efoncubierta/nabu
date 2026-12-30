package pictures

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"hash/crc32"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// made is a picture with its top left corner in red.
func made(t *testing.T, kind string, w, h int) []byte {
	t.Helper()
	m := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := range h {
		for x := range w {
			c := color.NRGBA{240, 240, 240, 255}
			if x < w/2 && y < h/2 {
				c = color.NRGBA{220, 0, 0, 255}
			}
			m.SetNRGBA(x, y, c)
		}
	}
	var b bytes.Buffer
	var err error
	if kind == "png" {
		err = png.Encode(&b, m)
	} else {
		err = jpeg.Encode(&b, m, nil)
	}
	if err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

// held is a photo as a phone writes it: lying down, with a note that says how it was held, and where.
func held(t *testing.T, how uint16) []byte {
	b := made(t, "jpeg", 60, 40)
	tiff := []byte("II*\x00\x08\x00\x00\x00\x01\x00\x12\x01\x03\x00\x01\x00\x00\x00")
	tiff = binary.LittleEndian.AppendUint16(tiff, how)
	tiff = append(tiff, "\x00\x00\x00\x00\x00\x00 40.4168 N, 3.7038 W"...)
	note := append([]byte("Exif\x00\x00"), tiff...)
	out := append([]byte{0xff, 0xd8, 0xff, 0xe1}, binary.BigEndian.AppendUint16(nil, uint16(len(note)+2))...)
	return append(append(out, note...), b[2:]...)
}

type shown struct {
	File, Data string
	W, H       int
	Alt        string
}

func deck(file string) json.RawMessage {
	b, _ := json.Marshal(map[string]any{"id": "talk", "title": "Año <1>", "pictures": map[string]any{"it": map[string]any{"file": file, "alt": "It"}}, "slides": []any{}})
	return b
}

func TestAFileIsWrittenOutInTheDeck(t *testing.T) {
	folder := t.TempDir()
	os.Mkdir(filepath.Join(folder, "shots"), 0o700)
	for name, b := range map[string][]byte{"a.png": made(t, "png", 300, 200), "shots/b.jpg": made(t, "jpeg", 4000, 1000)} {
		if err := os.WriteFile(filepath.Join(folder, name), b, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	for name, size := range map[string]image.Point{"a.png": {X: 300, Y: 200}, "shots/b.jpg": {X: 2000, Y: 500}} {
		out, err := Inline(deck(name), folder)
		if err != nil {
			t.Fatal(name, err)
		}
		var d struct {
			Title    string
			Pictures map[string]shown
		}
		if err := json.Unmarshal(out, &d); err != nil {
			t.Fatal(err)
		}
		p := d.Pictures["it"]
		_, code, _ := strings.Cut(p.Data, ";base64,")
		b, err := base64.StdEncoding.DecodeString(code)
		if err != nil {
			t.Fatal(err)
		}
		m, _, err := image.Decode(bytes.NewReader(b))
		if err != nil || m.Bounds().Size() != size || p.W != size.X || p.H != size.Y || p.File != "" || p.Alt != "It" || d.Title != "Año <1>" {
			t.Errorf("%s: %v, %d by %d, %q, %v", name, err, p.W, p.H, p.File, d.Title)
		}
	}
}

func TestWhatHasNoFileIsNotTouched(t *testing.T) {
	for _, s := range []string{`{ "id":"a",  "nodes":[] }`, `{"pictures":{"it":{"data":"data:image/png;base64,AAAA"}}}`, `[1]`, `{"pictures":7}`, `{"pictures":{"it":{"file":7}}}`} {
		if out, err := Inline(json.RawMessage(s), t.TempDir()); err != nil || string(out) != s {
			t.Errorf("%s became %s, %v", s, out, err)
		}
	}
}

func TestOnlyPicturesOfTheFolderAreRead(t *testing.T) {
	base := t.TempDir()
	folder := filepath.Join(base, "talk")
	os.Mkdir(folder, 0o700)
	write := func(name string, b []byte) {
		if err := os.WriteFile(name, b, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write(filepath.Join(base, "secret.png"), made(t, "png", 10, 10))
	write(filepath.Join(folder, "drawing.svg"), []byte(`<svg xmlns="http://www.w3.org/2000/svg"/>`))
	write(filepath.Join(folder, "words.png"), []byte("TOP SECRET"))
	whole := made(t, "png", 300, 300)
	write(filepath.Join(folder, "half.png"), whole[:len(whole)/2])
	huge := made(t, "png", 10, 10)
	binary.BigEndian.PutUint32(huge[16:], 60000) // it says that it is 60,000 wide
	binary.BigEndian.PutUint32(huge[20:], 60000)
	binary.BigEndian.PutUint32(huge[29:], crc32.ChecksumIEEE(huge[12:29]))
	write(filepath.Join(folder, "bomb.png"), huge)
	if f, err := os.Create(filepath.Join(folder, "heavy.png")); err != nil || f.Truncate(most+1) != nil || f.Close() != nil {
		t.Fatal("no heavy file")
	}
	if err := os.Symlink(filepath.Join(base, "secret.png"), filepath.Join(folder, "link.png")); err != nil {
		t.Fatal(err)
	}
	for name, why := range map[string]string{
		"../secret.png": "not in the folder", filepath.Join(base, "secret.png"): "not in the folder", "shots/../../secret.png": "not in the folder", "": "not in the folder",
		"link.png": "can't be read", "https://x.org/a.png": "is an address", "data:image/png;base64,AAAA": "is an address", "none.png": "there is no none.png", ".": "is not a file",
		"drawing.svg": "is not a picture in JPEG, PNG or WebP", "words.png": "is not a picture", "half.png": "is damaged", "bomb.png": "too large to open", "heavy.png": "are the most",
	} {
		if out, err := Inline(deck(name), folder); err == nil || !strings.Contains(err.Error(), why) || !strings.Contains(err.Error(), "the picture it") {
			t.Errorf("%q: %v, %d letters", name, err, len(out))
		}
	}
}

func TestAPhotoIsUprightAndForgetsWhereItWasTaken(t *testing.T) {
	// The corner that is red in the file, and where it has to be once it is upright.
	for how, want := range map[uint16][2]bool{1: {false, false}, 2: {true, false}, 3: {true, true}, 4: {false, true}, 5: {false, false}, 6: {true, false}, 7: {true, true}, 8: {false, true}, 99: {false, false}} {
		b := held(t, how)
		if !bytes.Contains(b, []byte("40.4168")) {
			t.Fatal("the test says nothing")
		}
		_, out, size, err := Smaller(b)
		if err != nil {
			t.Fatal(err)
		}
		m, _, err := image.Decode(bytes.NewReader(out))
		if err != nil {
			t.Fatal(err)
		}
		if up := how >= 5 && how <= 8; up != (size.Y > size.X) || bytes.Contains(out, []byte("40.4168")) || bytes.Contains(out, []byte("Exif")) {
			t.Errorf("held %d: %v", how, size)
		}
		x, y := size.X/4, size.Y/4
		if want[0] {
			x = size.X * 3 / 4
		}
		if want[1] {
			y = size.Y * 3 / 4
		}
		if r, g, _, _ := m.At(x, y).RGBA(); r>>8 < 180 || g>>8 > 60 {
			t.Errorf("held %d: the corner is not at %d, %d", how, x, y)
		}
	}
}

func TestAModelReadsMarksAndTheirPicturesStay(t *testing.T) {
	saved := json.RawMessage(`{"id":"talk","pictures":{"a":{"data":"data:image/png;base64,AAAA","w":3,"h":2,"alt":"A"},"b":{"data":"data:image/png;base64,BBBB","w":1,"h":1,"alt":"B"}}}`)
	short := Short(saved)
	if strings.Contains(string(short), "base64") || !strings.Contains(string(short), `"kept:26 letters"`) || !strings.Contains(string(short), `"alt":"A"`) {
		t.Fatalf("%s", short)
	}
	changed := json.RawMessage(strings.Replace(string(short), `"alt":"A"`, `"alt":"Another"`, 1))
	out, err := Restore(changed, func() (json.RawMessage, error) { return saved, nil })
	if err != nil || !strings.Contains(string(out), "base64,AAAA") || !strings.Contains(string(out), "base64,BBBB") || !strings.Contains(string(out), "Another") {
		t.Errorf("%s %v", out, err)
	}
	if out, err := Restore(saved, func() (json.RawMessage, error) { t.Error("asked for nothing"); return nil, nil }); err != nil || string(out) != string(saved) {
		t.Errorf("%s %v", out, err)
	}
}
