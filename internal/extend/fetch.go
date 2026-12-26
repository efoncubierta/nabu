package extend

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	largest  = 100 << 20 // of what is fetched
	unpacked = 500 << 20 // of what is in it
)

var checksum = regexp.MustCompile(`^[0-9a-f]{64}$`)

func (e Entry) far() bool { return strings.Contains(e.From, "://") }

// place is where an extension from an address is kept: beside the settings, under its checksum, so another content is another folder.
func (e Entry) place(file string) string {
	return filepath.Join(filepath.Dir(file), ".extensions", e.Sum)
}

func (e Entry) sure() error {
	switch {
	case !strings.HasPrefix(e.From, "https://"):
		return errors.New("an address of an extension starts with https://")
	case e.Version == "":
		return errors.New("version is missing: an extension from an address says which one it is")
	case e.Sum == "":
		return errors.New("sha256 is missing: the checksum of the file that you looked at, as sha256sum or shasum -a 256 gives it")
	case !checksum.MatchString(e.Sum):
		return errors.New("sha256 has 64 characters, from 0 to 9 and from a to f")
	}
	return nil
}

// Fetch gets the extensions of the settings that come from an address and are not here yet. A server never does it by itself: it is
// done once, for example when an image is built, and from then on nothing changes.
func Fetch(ctx context.Context, file string, web *http.Client) error {
	all, err := entries(file)
	if err != nil {
		return err
	}
	for _, e := range all {
		if !e.far() {
			continue
		}
		if err := e.fetch(ctx, file, web); err != nil {
			return fmt.Errorf("the extension in %s: %w", e.From, err)
		}
	}
	return nil
}

func (e Entry) fetch(ctx context.Context, file string, web *http.Client) error {
	if err := e.sure(); err != nil {
		return err
	}
	to := e.place(file)
	if _, err := os.Stat(to); err == nil {
		return nil
	}
	b, err := get(ctx, e.From, web)
	if err != nil {
		return err
	}
	if sum := sha256.Sum256(b); hex.EncodeToString(sum[:]) != e.Sum {
		return fmt.Errorf("what is there is not the one in the settings: its sha256 is %x", sum)
	}
	if err := os.MkdirAll(filepath.Dir(to), 0o755); err != nil {
		return err
	}
	temp, err := os.MkdirTemp(filepath.Dir(to), ".new-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(temp)
	if err := unpack(b, temp); err != nil {
		return err
	}
	x, err := read(temp, e)
	if err != nil {
		return err
	}
	if x.Version != e.Version {
		return fmt.Errorf("it has version %s, and the settings say %s", x.Version, e.Version)
	}
	return errors.Join(os.Chmod(temp, 0o755), os.Rename(temp, to)) // whole, or not at all
}

func get(ctx context.Context, from string, web *http.Client) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, "GET", from, nil)
	if err != nil {
		return nil, err
	}
	safe := *web
	safe.CheckRedirect = func(r *http.Request, via []*http.Request) error {
		if r.URL.Scheme != "https" || len(via) > 5 {
			return errors.New("it points to somewhere that is not an address that starts with https://")
		}
		return nil
	}
	a, err := safe.Do(r)
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	if a.StatusCode != 200 {
		return nil, errors.New("it answered " + a.Status)
	}
	b, err := io.ReadAll(io.LimitReader(a.Body, largest+1))
	if err == nil && len(b) > largest {
		err = fmt.Errorf("it is more than %d MB", largest>>20)
	}
	return b, err
}

// unpack takes a tar.gz apart. Many come with everything inside one folder, and that one is left out.
func unpack(b []byte, to string) error {
	files, size := map[string][]byte{}, int64(0)
	z, err := gzip.NewReader(bytes.NewReader(b))
	if err != nil {
		return errors.New("it is not a tar.gz file")
	}
	for r := tar.NewReader(z); ; {
		h, err := r.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return fmt.Errorf("it is not a tar.gz file that can be read: %w", err)
		}
		if h.Typeflag == tar.TypeDir || h.Typeflag == tar.TypeXGlobalHeader {
			continue
		}
		if h.Typeflag != tar.TypeReg {
			return fmt.Errorf("the file %s is not an ordinary one", h.Name)
		}
		if name := path.Clean(h.Name); filepath.IsLocal(name) && !strings.Contains(name, `\`) {
			if size += h.Size; size > unpacked {
				return fmt.Errorf("it has more than %d MB in it", unpacked>>20)
			}
			if files[name], err = io.ReadAll(r); err != nil {
				return err
			}
			continue
		}
		return fmt.Errorf("the file %s would go outside its folder", h.Name)
	}
	top := ""
	if files["extension.json"] == nil {
		for name := range files {
			first, _, _ := strings.Cut(name, "/")
			if top != "" && top != first+"/" {
				return errors.New("there is no extension.json in it")
			}
			top = first + "/"
		}
	}
	for name, text := range files {
		at := filepath.Join(to, strings.TrimPrefix(name, top))
		if err := errors.Join(os.MkdirAll(filepath.Dir(at), 0o755), os.WriteFile(at, text, 0o644)); err != nil {
			return err
		}
	}
	return nil
}
