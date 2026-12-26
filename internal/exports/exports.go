// Package exports makes the files that leave Nabu: materials for the player, slides in one file, and video.
package exports

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/extend"
)

// Exports makes one export at a time, and keeps the files in a folder for a while. They can always be made again.
type Exports struct {
	Engine *engine.Engine
	Source fs.FS
	Folder string
	Keep   time.Duration
	Tabs   int // pages that draw a video together
	// Check says what is wrong with one of the documents of some work.
	Check func(context.Context, Work, api.Document) ([]api.Problem, error)

	ctx  context.Context
	stop context.CancelFunc
	one  chan struct{}
	all  sync.WaitGroup

	mu   sync.Mutex
	jobs map[string]*job
}

// Work is what an export is made of.
type Work struct {
	api.ExportRequest
	Project api.Project
	// Documents are the ones asked for, and the scenes their decks show.
	Documents []api.Document
	// Make is for files that an extension makes. Material is what Nabu made for it, if it wants that.
	Make func(ctx context.Context, material []extend.File) ([]extend.File, error)
	With bool // a material
	// Ready is told when it is done.
	Ready func(api.Export)
}

type job struct {
	api.Export
	folder string
}

func (w Work) look() engine.Look { return engine.Look{Style: w.Project.Style, Lang: w.Project.Lang} }

func New(e *engine.Engine, source fs.FS, folder string) *Exports {
	x := &Exports{Engine: e, Source: source, Folder: folder, Keep: 7 * 24 * time.Hour, Tabs: max(1, min(6, runtime.NumCPU()/2)), one: make(chan struct{}, 1), jobs: map[string]*job{}}
	x.ctx, x.stop = context.WithCancel(context.Background())
	return x
}

// Close stops what is being made.
func (x *Exports) Close() { x.stop(); x.all.Wait() }

// Busy says whether something is being made.
func (x *Exports) Busy() bool {
	x.mu.Lock()
	defer x.mu.Unlock()
	for _, j := range x.jobs {
		if j.Status == "waiting" || j.Status == "working" {
			return true
		}
	}
	return false
}

// Start begins an export. Ask for it with Get.
func (x *Exports) Start(w Work) (api.Export, error) {
	x.clean()
	j := &job{Export: api.Export{ID: strings.ToLower(rand.Text()), Project: w.Project.ID, Kind: w.Kind, Status: "waiting"}}
	j.folder = filepath.Join(x.Folder, j.ID)
	if err := os.MkdirAll(filepath.Join(j.folder, "files"), 0o700); err != nil {
		return j.Export, err
	}
	x.mu.Lock()
	x.jobs[j.ID] = j
	x.mu.Unlock()
	asked := j.Export // before anybody else can change it
	x.all.Go(func() {
		select {
		case x.one <- struct{}{}:
			defer func() { <-x.one }()
		case <-x.ctx.Done():
			x.finish(j, w, x.ctx.Err())
			return
		}
		ctx, cancel := context.WithTimeoutCause(x.ctx, time.Hour, errors.New("it took more than an hour"))
		defer cancel()
		x.change(j, func(e *api.Export) { e.Status = "working" })
		do := map[string]func(context.Context, *job, Work) error{"material": x.material, "slides": x.slides, "video": x.video}[w.Kind]
		if w.Make != nil {
			do = x.extended
		}
		err := do(ctx, j, w)
		if err != nil && ctx.Err() != nil {
			err = context.Cause(ctx)
		}
		x.finish(j, w, err)
	})
	return asked, nil
}

func (x *Exports) change(j *job, do func(*api.Export)) {
	x.mu.Lock()
	defer x.mu.Unlock()
	do(&j.Export)
}

func (x *Exports) finish(j *job, w Work, err error) {
	var files []api.File
	if err == nil {
		root := filepath.Join(j.folder, "files")
		err = filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return err
			}
			i, err := d.Info()
			if err != nil {
				return err
			}
			rel, _ := filepath.Rel(root, p)
			files = append(files, api.File{Path: filepath.ToSlash(rel), Size: i.Size()})
			return nil
		})
	}
	defer func() {
		if e, err := x.Get(j.ID); err == nil && e.Status == "done" && w.Ready != nil {
			w.Ready(e)
		}
	}()
	x.change(j, func(e *api.Export) {
		e.Status, e.Files = "done", files
		if err != nil {
			var known *api.Error
			if errors.Is(err, context.Canceled) {
				known = &api.Error{Code: "stopped", Message: "the server stopped before it was finished: ask again"}
			} else if !errors.As(err, &known) {
				slog.Error("export failed", "export", e.ID, "error", err)
				known = &api.Error{Code: "failed", Message: err.Error()}
			}
			e.Status, e.Files, e.Error = "failed", nil, known
			os.RemoveAll(filepath.Join(j.folder, "files"))
		}
		b, _ := json.Marshal(e)
		if err := os.WriteFile(filepath.Join(j.folder, "export.json"), b, 0o600); err != nil {
			slog.Error("export not kept", "export", e.ID, "error", err)
		}
	})
}

var id = regexp.MustCompile(`^[a-z0-9]{20,40}$`)

// Get says how an export is going.
func (x *Exports) Get(name string) (e api.Export, err error) {
	x.mu.Lock()
	defer x.mu.Unlock()
	if j := x.jobs[name]; j != nil {
		return j.Export, nil
	}
	gone := &api.Error{Status: 404, Code: "not-found", Message: "there is no export called " + name + ". They are kept for a week"}
	if !id.MatchString(name) {
		return e, gone
	}
	b, err := os.ReadFile(filepath.Join(x.Folder, name, "export.json"))
	if errors.Is(err, fs.ErrNotExist) {
		return e, gone
	} else if err != nil {
		return e, err
	}
	return e, json.Unmarshal(b, &e)
}

// File gives the place of one file of a finished export.
func (x *Exports) File(name, path string) (string, error) {
	e, err := x.Get(name)
	if err != nil {
		return "", err
	}
	if !slices.ContainsFunc(e.Files, func(f api.File) bool { return f.Path == path }) { // only what it lists, so no path can leave the folder
		return "", &api.Error{Status: 404, Code: "not-found", Message: "the export has no file called " + path}
	}
	return filepath.Join(x.Folder, name, "files", filepath.FromSlash(path)), nil
}

// clean removes exports that are too old.
func (x *Exports) clean() {
	all, _ := os.ReadDir(x.Folder)
	for _, d := range all {
		i, err := os.Stat(filepath.Join(x.Folder, d.Name(), "export.json")) // one that is being made has none
		if err != nil || !id.MatchString(d.Name()) || time.Since(i.ModTime()) < x.Keep {
			continue
		}
		x.mu.Lock()
		delete(x.jobs, d.Name())
		x.mu.Unlock()
		os.RemoveAll(filepath.Join(x.Folder, d.Name()))
	}
}

func (j *job) write(path string, b []byte) error {
	to := filepath.Join(j.folder, "files", filepath.FromSlash(path))
	if err := os.MkdirAll(filepath.Dir(to), 0o700); err != nil {
		return err
	}
	return os.WriteFile(to, b, 0o600)
}
