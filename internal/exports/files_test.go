package exports

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gocloud.dev/blob"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/extend"
)

// everywhere runs a test on a folder, and on each address in NABU_TEST_FILES, with spaces between them.
func everywhere(t *testing.T, do func(t *testing.T, open func() *Files)) {
	for _, where := range append([]string{""}, strings.Fields(os.Getenv("NABU_TEST_FILES"))...) {
		name, _, _ := strings.Cut(where, "://")
		t.Run("in "+name, func(t *testing.T) {
			data := t.TempDir()
			do(t, func() *Files {
				f, err := OpenFiles(t.Context(), where, data)
				if err != nil {
					t.Fatal(err)
				}
				t.Cleanup(func() { f.Close() })
				return f
			})
		})
	}
}

func making(t *testing.T, f *Files) *Exports {
	x := New(nil, nil, t.TempDir(), f)
	t.Cleanup(x.Close)
	return x
}

func gives(files ...extend.File) Work {
	return Work{Workspace: "a", ExportRequest: api.ExportRequest{Kind: "words"}, Make: func(context.Context, []extend.File) ([]extend.File, error) { return files, nil }}
}

func until(t *testing.T, x *Exports, id, status string) api.Export {
	t.Helper()
	for end := time.Now().Add(20 * time.Second); ; time.Sleep(20 * time.Millisecond) {
		e, err := x.Get(t.Context(), "a", id)
		if err == nil && e.Status == status {
			return e
		}
		if time.Now().After(end) {
			t.Fatalf("it is not %s: %+v %v %v", status, e, e.Error, err)
		}
	}
}

func gone(err error) bool {
	var known *api.Error
	return errors.As(err, &known) && known.Status == 404
}

func has(t *testing.T, f *Files, key string) bool {
	t.Helper()
	ok, err := f.bucket.Exists(t.Context(), key)
	if err != nil {
		t.Fatal(err)
	}
	return ok
}

// What one server makes, another one gives: whole, a part of it, and to its workspace only.
func TestAnyServerGivesAFile(t *testing.T) {
	everywhere(t, func(t *testing.T, open func() *Files) {
		one, other := making(t, open()), making(t, open())
		e, err := one.Start(gives(extend.File{Path: "a b/ñ.txt", Data: []byte("0123456789")}, extend.File{Path: "x.html", Data: []byte("<p>")}))
		if err != nil {
			t.Fatal(err)
		}
		e = until(t, other, e.ID, "done")
		if len(e.Files) != 2 || e.Files[0].Path != "a b/ñ.txt" || e.Files[0].Size != 10 {
			t.Fatalf("%+v", e.Files)
		}
		f, err := other.File(t.Context(), "a", e.ID, "a b/ñ.txt")
		if err != nil {
			t.Fatal(err)
		}
		defer f.Close()
		if _, err := f.Seek(4, io.SeekStart); err != nil {
			t.Fatal(err)
		}
		if b, err := io.ReadAll(f); err != nil || string(b) != "456789" {
			t.Errorf("%q %v", b, err)
		}
		if _, err := other.File(t.Context(), "b", e.ID, "x.html"); !gone(err) {
			t.Errorf("another workspace: %v", err)
		}
		for _, path := range []string{"../export.json", "nothing"} {
			if _, err := other.File(t.Context(), "a", e.ID, path); !gone(err) {
				t.Errorf("%s: %v", path, err)
			}
		}
		if left, _ := os.ReadDir(one.Work); len(left) != 0 {
			t.Errorf("left in the folder for work: %v", left)
		}
		if err := other.Remove(t.Context(), "b", e.ID); !gone(err) || !has(t, one.Files, e.ID+"/files/x.html") {
			t.Errorf("removed by another workspace: %v", err)
		}
		if err := other.Remove(t.Context(), "a", e.ID); err != nil {
			t.Fatal(err)
		}
		if _, err := one.Get(t.Context(), "a", e.ID); !gone(err) || has(t, one.Files, e.ID+"/files/x.html") || has(t, one.Files, e.ID+"/export.json") {
			t.Errorf("it is still there: %v", err)
		}
	})
}

// One that is being made can be seen and stopped from another server, and leaves nothing.
func TestStoppingFromAnotherServer(t *testing.T) {
	everywhere(t, func(t *testing.T, open func() *Files) {
		one, other := making(t, open()), making(t, open())
		one.Beat = 50 * time.Millisecond
		stopped := make(chan struct{})
		w := gives()
		w.Make = func(ctx context.Context, _ []extend.File) ([]extend.File, error) {
			<-ctx.Done()
			close(stopped)
			return nil, ctx.Err()
		}
		e, err := one.Start(w)
		if err != nil {
			t.Fatal(err)
		}
		until(t, other, e.ID, "working")
		if err := other.Remove(t.Context(), "a", e.ID); err != nil {
			t.Fatal(err)
		}
		if _, err := other.Get(t.Context(), "a", e.ID); !gone(err) {
			t.Errorf("it is still there: %v", err)
		}
		select {
		case <-stopped:
		case <-time.After(20 * time.Second):
			t.Fatal("nobody told the one that makes it")
		}
		one.Close()
		for _, key := range []string{"/export.json", "/stop"} {
			if has(t, one.Files, e.ID+key) {
				t.Errorf("it left %s", key)
			}
		}
	})
}

// If a server dies, whoever waits is told.
func TestAServerThatDied(t *testing.T) {
	x := making(t, folder(t))
	id := strings.Repeat("a", 26)
	put(t, x.Files, id+"/export.json", `{"id":"`+id+`","workspace":"a","status":"working","seen":"`+time.Now().Add(-time.Hour).UTC().Format(time.RFC3339)+`"}`)
	if e, err := x.Get(t.Context(), "a", id); err != nil || e.Status != "failed" || e.Error == nil || e.Error.Code != "stopped" {
		t.Errorf("%+v %v", e, err)
	}
}

// Old exports go, and nothing that isn't one: a bucket may have other things in it, with any name.
func TestCleaningTakesOnlyExports(t *testing.T) {
	everywhere(t, func(t *testing.T, open func() *Files) {
		x := making(t, open())
		e, err := x.Start(gives(extend.File{Path: "x.txt", Data: []byte("x")}))
		if err != nil {
			t.Fatal(err)
		}
		until(t, x, e.ID, "done")
		theirs := []string{"holidayphotosofthefamily/1.jpg", "holidayphotosofthefamily/export.json", "a.txt"}
		for _, key := range theirs {
			put(t, x.Files, key, `{"id":"other"}`)
			defer x.Files.bucket.Delete(context.Background(), key)
		}
		x.clean(time.Hour)
		if !has(t, x.Files, e.ID+"/files/x.txt") {
			t.Error("it took a new one")
		}
		x.clean(-time.Minute)
		if has(t, x.Files, e.ID+"/files/x.txt") || has(t, x.Files, e.ID+"/export.json") {
			t.Error("it left an old one")
		}
		for _, key := range theirs {
			if !has(t, x.Files, key) {
				t.Errorf("it took %s", key)
			}
		}
	})
}

func TestAnAddressThatCantBeUsed(t *testing.T) {
	file := filepath.Join(t.TempDir(), "file")
	os.WriteFile(file, nil, 0o600)
	for _, where := range []string{"ftp://somewhere", "mem://", file} {
		if _, err := OpenFiles(t.Context(), where, t.TempDir()); err == nil || !strings.Contains(err.Error(), "NABU_FILES") {
			t.Errorf("%s: %v", where, err)
		}
	}
}

func folder(t *testing.T) *Files {
	f, err := OpenFiles(t.Context(), "", t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { f.Close() })
	return f
}

func put(t *testing.T, f *Files, key, text string) {
	t.Helper()
	if err := f.bucket.WriteAll(t.Context(), key, []byte(text), &blob.WriterOptions{ContentType: "text/plain"}); err != nil {
		t.Fatal(err)
	}
}
