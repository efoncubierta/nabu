// Package exports makes the files that leave Nabu: materials for the player, slides in one file, and video.
package exports

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"maps"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"gocloud.dev/blob"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/extend"
)

// Exports makes one export at a time, and keeps the files for a while. They can always be made again.
// Several servers can share the files: what one makes, all of them can give, follow and stop.
type Exports struct {
	Engine *engine.Engine
	Source fs.FS
	Work   string // folder for what is being made
	Files  *Files
	Keep   time.Duration
	Beat   time.Duration // how often one that is being made says so
	Tabs   int           // pages that draw a video together
	// Check says what is wrong with one of the documents of some work.
	Check func(context.Context, Work, api.Document) ([]api.Problem, error)

	ctx  context.Context
	stop context.CancelFunc
	one  chan struct{}
	all  sync.WaitGroup

	mu   sync.Mutex
	jobs map[string]*job // the ones being made here
}

const longest = time.Hour // that one may take

// Work is what an export is made of.
type Work struct {
	api.ExportRequest
	Project api.Project // empty but for its title, language and words if nothing was saved
	Look    engine.Look
	// Workspace is who can see it.
	Workspace string
	// Suffix goes after the name of a video, when there is more than one.
	Suffix string
	// Documents are the ones asked for, and the scenes their decks show.
	Documents []api.Document
	// Make is for files that an extension makes. Material is what Nabu made for it, if it wants that.
	Make func(ctx context.Context, material []extend.File) ([]extend.File, error)
	With bool // a material
}

// job is an export. What of it is JSON is its record in the storage, which every server reads.
type job struct {
	api.Export
	Workspace string    `json:"workspace"`
	Seen      time.Time `json:"seen"` // when the server that makes it was last there
	folder    string
	of        *job // the one that this is a part of
	before    int  // how much of that one was done when this began
	stop      context.CancelFunc
	gone      bool // somebody took it away while it was being made
}

func (j *job) unfinished() bool { return j.Status == "waiting" || j.Status == "working" }

// New makes exports in the folder work, and puts them in files when they are finished.
func New(e *engine.Engine, source fs.FS, work string, files *Files) *Exports {
	x := &Exports{Engine: e, Source: source, Work: work, Files: files, Keep: time.Hour, Beat: 5 * time.Second, Tabs: max(1, min(6, runtime.NumCPU()/2)), one: make(chan struct{}, 1), jobs: map[string]*job{}}
	x.ctx, x.stop = context.WithCancel(context.Background())
	x.all.Go(func() {
		tick := time.NewTicker(5 * time.Minute)
		defer tick.Stop()
		for x.ctx.Err() == nil {
			x.clean(x.Keep)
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

// Busy says whether something is being made here.
func (x *Exports) Busy() bool {
	x.mu.Lock()
	defer x.mu.Unlock()
	for _, j := range x.jobs {
		if j.unfinished() {
			return true
		}
	}
	return false
}

func newID() string { return strings.ToLower(rand.Text()) }

// Start begins an export. Ask for it with Get.
func (x *Exports) Start(w Work) (api.Export, error) {
	ctx, cancel := context.WithTimeoutCause(x.ctx, longest, errors.New("it took more than an hour"))
	j := &job{Workspace: w.Workspace, stop: cancel, Export: api.Export{ID: newID(), Project: w.Project.ID, Kind: w.Kind, Status: "waiting"}}
	j.folder = filepath.Join(x.Work, j.ID)
	asked := j.Export // before anybody else can change it
	if err := errors.Join(os.MkdirAll(filepath.Join(j.folder, "files"), 0o700), x.record(j)); err != nil {
		cancel()
		os.RemoveAll(j.folder)
		return asked, err
	}
	x.mu.Lock()
	x.jobs[j.ID] = j
	x.mu.Unlock()
	x.all.Go(func() {
		defer cancel()
		quiet := x.beat(j)
		select {
		case x.one <- struct{}{}:
			defer func() { <-x.one }()
		case <-ctx.Done():
			x.finish(ctx, j, quiet, context.Cause(ctx))
			return
		}
		x.change(j, func(e *api.Export) { e.Status = "working" })
		do := map[string]func(context.Context, *job, Work) error{"material": x.material, "slides": x.slides, "video": x.video, "card": x.card, "article": x.article, "all": x.set}[w.Kind]
		if w.Make != nil {
			do = x.extended
		}
		x.finish(ctx, j, quiet, do(ctx, j, w))
	})
	return asked, nil
}

func (x *Exports) change(j *job, do func(*api.Export)) {
	x.mu.Lock()
	defer x.mu.Unlock()
	do(&j.Export)
	if j.of != nil {
		j.of.Done, j.of.All = j.before+j.Done, max(j.of.All, j.before+j.All)
		if len(j.Silent) > 0 {
			j.of.Silent = j.Silent
		}
	}
}

// soon is for what has to be done even if the server is stopping.
func soon() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), 20*time.Second)
}

// record writes down how an export is going, for every server.
func (x *Exports) record(j *job) error {
	x.mu.Lock()
	j.Seen = time.Now().UTC()
	b, err := json.Marshal(j)
	x.mu.Unlock()
	if err != nil {
		return err
	}
	ctx, cancel := soon()
	defer cancel()
	return x.Files.bucket.WriteAll(ctx, j.ID+"/export.json", b, &blob.WriterOptions{ContentType: "application/json"})
}

// beat records an export now and then while it is being made, and stops it if another server was asked to.
// It gives what ends that.
func (x *Exports) beat(j *job) func() {
	ctx, cancel := context.WithCancel(x.ctx)
	var over sync.WaitGroup
	over.Go(func() {
		tick := time.NewTicker(x.Beat)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
			}
			if x.toStop(ctx, j) {
				j.stop()
				return
			}
			if err := x.record(j); err != nil {
				slog.Warn("export not recorded", "export", j.ID, "error", err)
			}
		}
	})
	return func() { cancel(); over.Wait() }
}

// toStop is whether somebody took it away, here or in another server.
func (x *Exports) toStop(ctx context.Context, j *job) bool {
	asked, _ := x.Files.bucket.Exists(ctx, j.ID+"/stop")
	x.mu.Lock()
	defer x.mu.Unlock()
	j.gone = j.gone || asked
	return j.gone
}

func (x *Exports) finish(ctx context.Context, j *job, quiet func(), err error) {
	var files []api.File
	if err == nil {
		var all []fileInfo
		all, err = x.Files.take(ctx, filepath.Join(j.folder, "files"), j.ID)
		for _, f := range all {
			files = append(files, api.File{Path: f.path, Size: f.size})
		}
	}
	if err != nil && ctx.Err() != nil {
		err = context.Cause(ctx)
	}
	os.RemoveAll(j.folder)
	quiet() // so that nothing is recorded after the end
	x.change(j, func(e *api.Export) {
		e.Status, e.Files = "done", files
		if err != nil {
			var known *api.Error
			if errors.Is(err, context.Canceled) {
				known = stopped()
			} else if !errors.As(err, &known) {
				slog.Error("export failed", "export", e.ID, "error", err)
				known = &api.Error{Code: "failed", Message: err.Error()}
			}
			e.Status, e.Files, e.Error = "failed", nil, known
		}
		e.Until = time.Now().Add(x.Keep).UTC().Format(time.RFC3339)
	})
	// Recorded first and asked after, and Remove does the opposite, so one of them sees the other.
	lost := x.record(j)
	last, cancel := soon()
	defer cancel()
	if x.toStop(last, j) {
		lost = x.Files.remove(last, j.ID)
	}
	if lost != nil {
		slog.Error("export not kept", "export", j.ID, "error", lost)
		return // it stays in memory, so that whoever asks here is told
	}
	x.mu.Lock()
	delete(x.jobs, j.ID)
	x.mu.Unlock()
}

func stopped() *api.Error {
	return &api.Error{Code: "stopped", Message: "the server stopped before it was finished: ask again"}
}

var id = regexp.MustCompile(`^[a-z0-9]{20,40}$`)

// read gives the record of an export, or nil if there is none with that name.
func (x *Exports) read(ctx context.Context, name string) (*job, error) {
	if !id.MatchString(name) {
		return nil, nil
	}
	b, err := x.Files.bucket.ReadAll(ctx, name+"/export.json")
	if missing(err) {
		return nil, nil
	} else if err != nil {
		return nil, err
	}
	j := &job{}
	if err := json.Unmarshal(b, j); err != nil || j.ID != name {
		return nil, nil // something else, that isn't Nabu's
	}
	return j, nil
}

// find gives an export of a workspace. One of another workspace is not there. mine is whether it is made here.
func (x *Exports) find(ctx context.Context, workspace, name string) (found job, mine bool, err error) {
	none := &api.Error{Status: 404, Code: "not-found", Message: "there is no export called " + name + ". They are kept for " + strings.TrimSuffix(x.Keep.String(), "0m0s")}
	x.mu.Lock()
	j := x.jobs[name]
	if j != nil {
		found, mine = *j, true
	}
	x.mu.Unlock()
	if !mine {
		if j, err = x.read(ctx, name); err != nil {
			return found, false, err
		} else if j == nil {
			return found, false, none
		}
		found = *j
	}
	if found.Workspace != workspace || found.gone {
		return found, mine, none
	}
	if end, err := time.Parse(time.RFC3339, found.Until); err == nil && time.Now().After(end) {
		return found, mine, none
	}
	if !mine && found.unfinished() {
		if asked, err := x.Files.bucket.Exists(ctx, name+"/stop"); err != nil {
			return found, false, err
		} else if asked {
			return found, false, none
		}
		if time.Since(found.Seen) > 2*time.Minute { // the clocks of two servers are never the same
			found.Status, found.Error = "failed", stopped()
		}
	}
	return found, mine, nil
}

// Get says how an export is going.
func (x *Exports) Get(ctx context.Context, workspace, name string) (api.Export, error) {
	j, _, err := x.find(ctx, workspace, name)
	if err != nil {
		return api.Export{}, err
	}
	return j.Export, nil
}

// Remove takes an export away, also while it is being made.
func (x *Exports) Remove(ctx context.Context, workspace, name string) error {
	j, mine, err := x.find(ctx, workspace, name)
	if err != nil {
		return err
	}
	if mine {
		x.mu.Lock()
		here := x.jobs[name]
		if here != nil { // whatever finish still does, it sees this at the end and takes everything away
			here.gone = true
			here.stop()
		}
		x.mu.Unlock()
		if j.unfinished() {
			return nil
		}
	} else if j.unfinished() { // another server has to stop
		if err := x.Files.bucket.WriteAll(ctx, name+"/stop", nil, nil); err != nil {
			return err
		}
		if now, err := x.read(ctx, name); err != nil || now == nil || now.unfinished() {
			return err
		}
	}
	return x.Files.remove(ctx, name)
}

// RemoveAll takes away what was made in a workspace.
func (x *Exports) RemoveAll(ctx context.Context, workspace string) error {
	names, bad := x.Files.ids(ctx)
	for _, name := range names {
		var known *api.Error
		if err := x.Remove(ctx, workspace, name); err != nil && !errors.As(err, &known) {
			bad = errors.Join(bad, err)
		}
	}
	return bad
}

// File opens one file of a finished export.
func (x *Exports) File(ctx context.Context, workspace, name, path string) (*blob.Reader, error) {
	e, err := x.Get(ctx, workspace, name)
	if err != nil {
		return nil, err
	}
	none := &api.Error{Status: 404, Code: "not-found", Message: "the export has no file called " + path}
	if !slices.ContainsFunc(e.Files, func(f api.File) bool { return f.Path == path }) { // only what it lists, so no path can leave the export
		return nil, none
	}
	r, err := x.Files.bucket.NewReader(ctx, name+"/files/"+path, nil)
	if missing(err) {
		return nil, none
	}
	return r, err
}

// clean removes exports that are too old, whoever made them, and what was left in the folder for work.
func (x *Exports) clean(keep time.Duration) {
	if x.Files == nil {
		return
	}
	ctx, cancel := context.WithTimeout(x.ctx, 5*time.Minute)
	defer cancel()
	names, err := x.Files.ids(ctx)
	for _, name := range names {
		about, bad := x.Files.bucket.Attributes(ctx, name+"/export.json")
		if missing(bad) {
			continue
		} else if bad != nil {
			err = errors.Join(err, bad)
			continue
		}
		if time.Since(about.ModTime) < keep {
			continue
		}
		// Its name is not enough: a bucket can have anything.
		if j, bad := x.read(ctx, name); bad != nil || j == nil {
			err = errors.Join(err, bad)
			continue
		}
		err = errors.Join(err, x.Files.remove(ctx, name))
	}
	x.mu.Lock()
	maps.DeleteFunc(x.jobs, func(_ string, j *job) bool { // the ones that could not be recorded
		end, bad := time.Parse(time.RFC3339, j.Until)
		return bad == nil && time.Now().After(end)
	})
	x.mu.Unlock()
	if err != nil && ctx.Err() == nil {
		slog.Warn("old exports not removed", "error", err)
	}
	left, _ := os.ReadDir(x.Work)
	for _, d := range left {
		if i, err := d.Info(); err == nil && id.MatchString(d.Name()) && time.Since(i.ModTime()) > 3*longest {
			os.RemoveAll(filepath.Join(x.Work, d.Name()))
		}
	}
}

func (j *job) read(path string) ([]byte, error) {
	return os.ReadFile(filepath.Join(j.folder, "files", filepath.FromSlash(path)))
}

func (j *job) write(path string, b []byte) error {
	to := filepath.Join(j.folder, "files", filepath.FromSlash(path))
	if err := os.MkdirAll(filepath.Dir(to), 0o700); err != nil {
		return err
	}
	return os.WriteFile(to, b, 0o600)
}
