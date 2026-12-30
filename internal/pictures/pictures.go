// Package pictures writes the pictures of a deck out in it. An author names a file, and what comes out is whole by itself.
package pictures

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

const (
	widest = 2000     // dots on the longest side, as the engine says
	most   = 40 << 20 // bytes of a file
	dots   = 80e6     // of a file: more would take all the memory there is
)

// Inline reads the files that the pictures of a deck name, from its folder and from nowhere else, and gives the deck with them written out.
// What is not a deck, or names no file, comes back as it was, to the letter. Without a folder, a deck that names a file is refused.
func Inline(doc json.RawMessage, folder string) (json.RawMessage, error) {
	var deck struct {
		Pictures map[string]map[string]json.RawMessage
	}
	if json.Unmarshal(doc, &deck) != nil {
		return doc, nil // the checker says what is wrong with it
	}
	some := false
	for id, p := range deck.Pictures {
		var name string
		if p["file"] == nil || p["data"] != nil || json.Unmarshal(p["file"], &name) != nil {
			continue
		}
		if folder == "" {
			return nil, fmt.Errorf("the picture %s is a file, and it is not known in which folder: give the deck as a file", id)
		}
		data, w, h, err := read(folder, name)
		if err != nil {
			return nil, fmt.Errorf("the picture %s: %w", id, err)
		}
		p["data"], p["w"], p["h"] = quoted(data), number(w), number(h)
		delete(p, "file")
		some = true
	}
	if !some {
		return doc, nil
	}
	var whole map[string]json.RawMessage
	if err := json.Unmarshal(doc, &whole); err != nil {
		return nil, err
	}
	for k := range whole { // Go finds names without looking at capitals, and the format does look
		if k != "pictures" && strings.EqualFold(k, "pictures") {
			return doc, nil
		}
	}
	var err error
	if whole["pictures"], err = json.Marshal(deck.Pictures); err != nil {
		return nil, err
	}
	return json.Marshal(whole)
}

func quoted(s string) json.RawMessage { b, _ := json.Marshal(s); return b }
func number(n int) json.RawMessage    { return fmt.Appendf(nil, "%d", n) }

func read(folder, name string) (data string, w, h int, err error) {
	if strings.Contains(name, "://") || strings.HasPrefix(name, "data:") {
		return "", 0, 0, fmt.Errorf("%.60s is an address, and nothing is fetched: save it in the folder of the deck, and write its name", name)
	}
	if !filepath.IsLocal(filepath.FromSlash(name)) {
		return "", 0, 0, fmt.Errorf("%s is not in the folder of the deck", name)
	}
	// A root doesn't follow a link that leads out of it.
	root, err := os.OpenRoot(folder)
	if err != nil {
		return "", 0, 0, err
	}
	defer root.Close()
	about, err := root.Stat(filepath.FromSlash(name))
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return "", 0, 0, fmt.Errorf("there is no %s in the folder of the deck", name)
		}
		return "", 0, 0, fmt.Errorf("%s can't be read from the folder of the deck", name)
	}
	if !about.Mode().IsRegular() {
		return "", 0, 0, fmt.Errorf("%s is not a file", name)
	}
	if about.Size() > most {
		return "", 0, 0, fmt.Errorf("%s has %d MB, and %d are the most", name, about.Size()>>20, most>>20)
	}
	f, err := root.Open(filepath.FromSlash(name))
	if err != nil {
		return "", 0, 0, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, most+1))
	if err != nil {
		return "", 0, 0, err
	}
	kind, out, size, err := Smaller(b)
	if err != nil {
		return "", 0, 0, fmt.Errorf("%s %w", name, err)
	}
	return "data:image/" + kind + ";base64," + base64.StdEncoding.EncodeToString(out), size.X, size.Y, nil
}

// Smaller gives a picture that a slide can hold. It is always written again, so what a camera adds, such as the place where a photo was taken, is left behind.
func Smaller(b []byte) (kind string, out []byte, size image.Point, err error) {
	about, from, err := image.DecodeConfig(bytes.NewReader(b))
	if err != nil {
		return "", nil, size, errors.New("is not a picture in JPEG, PNG or WebP")
	}
	if float64(about.Width)*float64(about.Height) > dots {
		return "", nil, size, fmt.Errorf("is %d by %d dots, which is too large to open", about.Width, about.Height)
	}
	src, _, err := image.Decode(bytes.NewReader(b))
	if err != nil {
		return "", nil, size, errors.New("is damaged, or not all of it is there")
	}
	turn := 1
	if from == "jpeg" {
		turn = orientation(b)
	}
	at := src.Bounds()
	w, h := at.Dx(), at.Dy()
	if long := max(w, h); long > widest {
		w, h = max(1, w*widest/long), max(1, h*widest/long)
	}
	flat := image.NewNRGBA(image.Rect(0, 0, w, h))
	if w == at.Dx() && h == at.Dy() {
		draw.Draw(flat, flat.Bounds(), src, at.Min, draw.Src)
	} else {
		draw.CatmullRom.Scale(flat, flat.Bounds(), src, at, draw.Src, nil)
	}
	flat = turned(flat, turn)
	size = flat.Bounds().Size()
	// A screenshot stays sharp in PNG. A photo is many times lighter in JPEG, which has nothing to see through.
	var photo, sharp bytes.Buffer
	if from == "png" || !flat.Opaque() {
		if err = (&png.Encoder{CompressionLevel: png.BestCompression}).Encode(&sharp, flat); err != nil {
			return "", nil, size, err
		}
	}
	if flat.Opaque() {
		if err = jpeg.Encode(&photo, flat, &jpeg.Options{Quality: 88}); err != nil {
			return "", nil, size, err
		}
	}
	if sharp.Len() > 0 && (photo.Len() == 0 || sharp.Len() < 3*photo.Len()) {
		return "png", sharp.Bytes(), size, nil
	}
	return "jpeg", photo.Bytes(), size, nil
}

// orientation is how the camera was held, from 1 to 8, as EXIF says it. 1 is upright.
func orientation(b []byte) int {
	for i := 2; i+4 <= len(b) && b[i] == 0xff; {
		mark, n := b[i+1], int(binary.BigEndian.Uint16(b[i+2:]))
		if mark == 0xda || n < 2 || i+2+n > len(b) {
			break
		}
		if part := b[i+4 : i+2+n]; mark == 0xe1 && len(part) > 14 && string(part[:6]) == "Exif\x00\x00" {
			t := part[6:]
			var order binary.ByteOrder = binary.BigEndian
			if string(t[:2]) == "II" {
				order = binary.LittleEndian
			}
			at := int(order.Uint32(t[4:]))
			if at < 8 || at+2 > len(t) {
				return 1
			}
			for k, all := 0, int(order.Uint16(t[at:])); k < all && at+2+12*(k+1) <= len(t); k++ {
				if e := t[at+2+12*k:]; order.Uint16(e) == 0x0112 {
					if v := int(order.Uint16(e[8:])); v >= 1 && v <= 8 {
						return v
					}
				}
			}
			return 1
		}
		i += 2 + n
	}
	return 1
}

func turned(src *image.NRGBA, how int) *image.NRGBA {
	if how == 1 {
		return src
	}
	w, h := src.Rect.Dx(), src.Rect.Dy()
	out := image.NewNRGBA(image.Rect(0, 0, w, h))
	if how > 4 {
		out = image.NewNRGBA(image.Rect(0, 0, h, w))
	}
	for y := range h {
		for x := range w {
			a, b := x, y
			switch how {
			case 2:
				a = w - 1 - x
			case 3:
				a, b = w-1-x, h-1-y
			case 4:
				b = h - 1 - y
			case 5:
				a, b = y, x
			case 6:
				a, b = h-1-y, x
			case 7:
				a, b = h-1-y, w-1-x
			case 8:
				a, b = y, w-1-x
			}
			out.SetNRGBA(a, b, src.NRGBAAt(x, y))
		}
	}
	return out
}

// kept stands for a picture that is saved, for whoever has no use for its letters.
const kept = "kept:"

// each goes through the pictures of a deck and says if one changed.
func each(doc json.RawMessage, change func(id string, p map[string]json.RawMessage, data string) error) (json.RawMessage, error) {
	var d map[string]json.RawMessage
	var all map[string]map[string]json.RawMessage
	if json.Unmarshal(doc, &d) != nil || json.Unmarshal(d["pictures"], &all) != nil {
		return doc, nil
	}
	some := false
	for id, p := range all {
		var data string
		if json.Unmarshal(p["data"], &data) != nil {
			continue
		}
		if err := change(id, p, data); err != nil {
			return nil, err
		}
		some = some || string(p["data"]) != string(quoted(data))
	}
	if !some {
		return doc, nil
	}
	b, err := json.Marshal(all)
	if err != nil {
		return nil, err
	}
	d["pictures"] = b
	return json.Marshal(d)
}

// Short puts a mark in the place of each picture, for a model that reads the deck: they are millions of letters that say nothing to it.
func Short(doc json.RawMessage) json.RawMessage {
	out, err := each(doc, func(_ string, p map[string]json.RawMessage, data string) error {
		if strings.HasPrefix(data, "data:") {
			p["data"] = quoted(fmt.Sprintf("%s%d letters", kept, len(data)))
		}
		return nil
	})
	if err != nil {
		return doc
	}
	return out
}

// Restore puts the pictures that are saved in the place of their marks. saved is asked for only if there is one.
func Restore(doc json.RawMessage, saved func() (json.RawMessage, error)) (json.RawMessage, error) {
	var old struct {
		Pictures map[string]map[string]json.RawMessage
	}
	return each(doc, func(id string, p map[string]json.RawMessage, data string) error {
		if !strings.HasPrefix(data, kept) {
			return nil
		}
		if old.Pictures == nil {
			b, err := saved()
			if err != nil {
				return err
			}
			if err := json.Unmarshal(b, &old); err != nil {
				return err
			}
		}
		if there := old.Pictures[id]["data"]; there != nil {
			p["data"], p["w"], p["h"] = there, old.Pictures[id]["w"], old.Pictures[id]["h"]
		}
		return nil // one that is not there is told by the checker
	})
}
