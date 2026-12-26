package exports

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"gocloud.dev/blob"
	_ "gocloud.dev/blob/azureblob"
	"gocloud.dev/blob/fileblob"
	_ "gocloud.dev/blob/gcsblob"
	_ "gocloud.dev/blob/s3blob"
	"gocloud.dev/gcerrors"
)

// Files is where finished exports are: a folder, or a bucket that several servers share.
// Each export has <id>/export.json, which says what it is, and <id>/files/.
type Files struct {
	Where  string // for people, without the options of its address
	bucket *blob.Bucket
	folder string // empty if it is a bucket
}

// OpenFiles opens the storage at an address, or a folder. Without either it is the folder exports in data.
// It writes there once, so that a wrong key or permission is known when the server starts and not after a long video.
func OpenFiles(ctx context.Context, where, data string) (*Files, error) {
	bad := func(err error) (*Files, error) {
		return nil, fmt.Errorf("finished files can't be kept in %s, so check NABU_FILES: %w", first(where, data), err)
	}
	f := &Files{}
	kind, rest, address := strings.Cut(where, "://")
	var err error
	if address {
		if kind != "s3" && kind != "gs" && kind != "azblob" {
			return bad(errors.New("it has to be a folder, or start with s3://, gs:// or azblob://"))
		}
		name, _, _ := strings.Cut(rest, "?")
		f.Where = kind + "://" + name
		f.bucket, err = blob.OpenBucket(ctx, where)
	} else {
		if f.folder = where; where == "" {
			f.folder = filepath.Join(data, "exports")
		}
		f.Where = f.folder
		if err := os.MkdirAll(f.folder, 0o700); err != nil {
			return bad(err)
		}
		f.bucket, err = fileblob.OpenBucket(f.folder, &fileblob.Options{NoTempDir: true, DirFileMode: 0o700, Metadata: fileblob.MetadataDontWrite})
	}
	if err != nil {
		return bad(err)
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	try := "nabu-check-" + newID()
	if err := f.bucket.WriteAll(ctx, try, []byte("Nabu can write here"), nil); err != nil {
		f.Close()
		return bad(err)
	}
	if err := f.bucket.Delete(ctx, try); err != nil {
		f.Close()
		return bad(err)
	}
	return f, nil
}

func first(a, b string) string {
	if a, _, _ = strings.Cut(a, "?"); a != "" {
		return a
	}
	return b
}

func (f *Files) Close() error { return f.bucket.Close() }

// take copies a folder into an export, and gives the list.
func (f *Files) take(ctx context.Context, from, id string) (all []fileInfo, err error) {
	err = filepath.WalkDir(from, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		rel, err := filepath.Rel(from, p)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		b, err := os.Open(p)
		if err != nil {
			return err
		}
		defer b.Close()
		i, err := b.Stat()
		if err != nil {
			return err
		}
		all = append(all, fileInfo{rel, i.Size()})
		return f.bucket.Upload(ctx, id+"/files/"+rel, b, &blob.WriterOptions{ContentType: typeOf(rel)})
	})
	return all, err
}

type fileInfo struct {
	path string
	size int64
}

func typeOf(name string) string {
	if t := mime.TypeByExtension(path.Ext(name)); t != "" {
		return t
	}
	return "application/octet-stream"
}

// remove takes away an export. What says that it is one goes last, so that whoever is interrupted can begin again.
func (f *Files) remove(ctx context.Context, id string) error {
	if f.folder != "" {
		return os.RemoveAll(filepath.Join(f.folder, id))
	}
	for all := f.bucket.List(&blob.ListOptions{Prefix: id + "/files/"}); ; {
		o, err := all.Next(ctx)
		if err == io.EOF {
			break
		} else if err != nil {
			return err
		}
		if err := f.bucket.Delete(ctx, o.Key); err != nil && !missing(err) {
			return err
		}
	}
	for _, key := range []string{"/export.json", "/stop"} {
		if err := f.bucket.Delete(ctx, id+key); err != nil && !missing(err) {
			return err
		}
	}
	return nil
}

// ids are the names at the top that could be of exports. Only its export.json says if one is.
func (f *Files) ids(ctx context.Context) (all []string, err error) {
	if f.folder != "" { // the list of the library fails if a file goes away meanwhile
		in, err := os.ReadDir(f.folder)
		for _, d := range in {
			if d.IsDir() && id.MatchString(d.Name()) {
				all = append(all, d.Name())
			}
		}
		return all, err
	}
	for list := f.bucket.List(&blob.ListOptions{Delimiter: "/"}); ; {
		o, err := list.Next(ctx)
		if err == io.EOF {
			return all, nil
		} else if err != nil {
			return all, err
		}
		if name := strings.TrimSuffix(o.Key, "/"); o.IsDir && id.MatchString(name) {
			all = append(all, name)
		}
	}
}

func missing(err error) bool { return gcerrors.Code(err) == gcerrors.NotFound }
