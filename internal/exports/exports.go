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

const longest = time.Hour // that one may take

// Work is what an export is made of.
type Work struct {
	api.ExportRequest
	Project api.Project // empty but for its title, language and words if nothing was saved
	Look    engine.Look
	// Workspace is who can see it.
	Workspace string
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
	Workspace string `json:"workspace"`
	folder    string
	stop      context.CancelFunc
	gone      bool // somebody took it away while it was being made
}

func New(e *engine.Engine, source fs.FS, folder string) *Exports {
	x := &Exports{Engine: e, Source: source, Folder: folder, Keep: time.Hour, Tabs: max(1, min(6, runtime.NumCPU()/2)), one: make(chan struct{}, 1), jobs: map[string]*job{}}
	x.ctx, x.stop = context.WithCancel(context.Background())
	x.all.Go(func() {
		tick := time.NewTicker(time.Minute)
		defer tick.Stop()
		for x.ctx.Err() == nil {
			x.clean()
			select {
			case <-x.ctx.Done():
			case <-tick.C:
			}
		}
	})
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
	ctx, cancel := context.WithTimeoutCause(x.ctx, longest, errors.New("it took more than an hour"))
	j := &job{Workspace: w.Workspace, stop: cancel, Export: api.Export{ID: strings.ToLower(rand.Text()), Project: w.Project.ID, Kind: w.Kind, Status: "waiting"}}
	j.folder = filepath.Join(x.Folder, j.ID)
	if err := os.MkdirAll(filepath.Join(j.folder, "files"), 0o700); err != nil {
		cancel()
		return j.Export, err
	}
	x.mu.Lock()
	x.jobs[j.ID] = j
	x.mu.Unlock()
	asked := j.Export // before anybody else can change it
	x.all.Go(func() {
		defer cancel()
		select {
		case x.one <- struct{}{}:
			defer func() { <-x.one }()
		case <-ctx.Done():
			x.finish(j, w, context.Cause(ctx))
			return
		}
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
		if e, err := x.Get(j.Workspace, j.ID); err == nil && e.Status == "done" && w.Ready != nil {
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
		e.Until = time.Now().Add(x.Keep).UTC().Format(time.RFC3339)
		if j.gone {
			os.RemoveAll(j.folder)
			return
		}
		b, _ := json.Marshal(j)
		if err := os.WriteFile(filepath.Join(j.folder, "export.json"), b, 0o600); err != nil {
			slog.Error("export not kept", "export", e.ID, "error", err)
		}
	})
}

var id = regexp.MustCompile(`^[a-z0-9]{20,40}$`)

// find gives an export of a workspace. One of another workspace is not there. It needs the lock.
func (x *Exports) find(workspace, name string) (*job, error) {
	gone := &api.Error{Status: 404, Code: "not-found", Message: "there is no export called " + name + ". They are kept for " + strings.TrimSuffix(x.Keep.String(), "0m0s")}
	j := x.jobs[name]
	if j == nil {
		if !id.MatchString(name) {
			return nil, gone
		}
		j = &job{Workspace: workspace, folder: filepath.Join(x.Folder, name)}
		b, err := os.ReadFile(filepath.Join(j.folder, "export.json"))
		if errors.Is(err, fs.ErrNotExist) {
			return nil, gone
		} else if err != nil {
			return nil, err
		}
		if err := json.Unmarshal(b, j); err != nil {
			return nil, err
		}
	}
	if j.Workspace != workspace {
		return nil, gone
	}
	if end, err := time.Parse(time.RFC3339, j.Until); err == nil && time.Now().After(end) {
		return nil, gone
	}
	return j, nil
}

// Get says how an export is going.
func (x *Exports) Get(workspace, name string) (api.Export, error) {
	x.mu.Lock()
	defer x.mu.Unlock()
	j, err := x.find(workspace, name)
	if err != nil {
		return api.Export{}, err
	}
	return j.Export, nil
}

// Remove takes an export away, also while it is being made.
func (x *Exports) Remove(workspace, name string) error {
	x.mu.Lock()
	defer x.mu.Unlock()
	j, err := x.find(workspace, name)
	if err != nil {
		return err
	}
	delete(x.jobs, name)
	if j.gone = true; j.stop != nil {
		j.stop()
	}
	return os.RemoveAll(j.folder)
}

// RemoveAll takes away what was made in a workspace.
func (x *Exports) RemoveAll(workspace string) error {
	names := map[string]bool{}
	files, _ := os.ReadDir(x.Folder)
	for _, d := range files {
		names[d.Name()] = true
	}
	x.mu.Lock()
	for name := range x.jobs {
		names[name] = true
	}
	x.mu.Unlock()
	var bad error
	for name := range names {
		var known *api.Error
		if err := x.Remove(workspace, name); err != nil && !errors.As(err, &known) {
			bad = errors.Join(bad, err)
		}
	}
	return bad
}

// File gives the place of one file of a finished export.
func (x *Exports) File(workspace, name, path string) (string, error) {
	e, err := x.Get(workspace, name)
	if err != nil {
		return "", err
	}
	if !slices.ContainsFunc(e.Files, func(f api.File) bool { return f.Path == path }) { // only what it lists, so no path can leave the folder
		return "", &api.Error{Status: 404, Code: "not-found", Message: "the export has no file called " + path}
	}
	return filepath.Join(x.Folder, name, "files", filepath.FromSlash(path)), nil
}

// clean removes exports that are too old, and what a server left when it was stopped in the middle of one.
func (x *Exports) clean() {
	all, _ := os.ReadDir(x.Folder)
	for _, d := range all {
		folder := filepath.Join(x.Folder, d.Name())
		i, err := os.Stat(filepath.Join(folder, "export.json"))
		keep := x.Keep
		if err != nil { // one that is being made has none
			i, err = os.Stat(folder)
			keep += 2 * longest
		}
		if err != nil || !id.MatchString(d.Name()) || time.Since(i.ModTime()) < keep {
			continue
		}
		x.mu.Lock()
		delete(x.jobs, d.Name())
		x.mu.Unlock()
		os.RemoveAll(folder)
	}
}

func (j *job) write(path string, b []byte) error {
	to := filepath.Join(j.folder, "files", filepath.FromSlash(path))
	if err := os.MkdirAll(filepath.Dir(to), 0o700); err != nil {
		return err
	}
	return os.WriteFile(to, b, 0o600)
}
