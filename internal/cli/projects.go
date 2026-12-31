package cli

import (
	"cmp"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/local"
)

func (c *command) projects(args []string) (int, error) {
	if _, err := c.flags("projects", args, 0, "", nil); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	all, err := ask.Projects(c.ctx)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(all)
		return fine, nil
	}
	for _, p := range all {
		fmt.Fprintf(c.out, "%s\tproject: %s, in %s\n", p.ID, p.Title, p.Style)
	}
	if len(all) == 0 {
		fmt.Fprintln(c.out, "no projects yet: nabu project <name> -style <style> makes one")
	}
	return fine, nil
}

func (c *command) project(args []string) (int, error) {
	var q api.ProjectRequest
	rest, err := c.flags("project", args, 1, "<project>", func(f *flag.FlagSet) {
		f.StringVar(&q.Style, "style", "", "style to draw it in; makes the project if there is none")
		f.StringVar(&q.Title, "title", "", "title for people")
		f.StringVar(&q.Lang, "lang", "", "language code, such as en or es")
	})
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	if q.Style+q.Title+q.Lang != "" {
		p, err := ask.PutProject(c.ctx, rest[0], q)
		if err != nil {
			return 0, err
		}
		if !c.json {
			for _, b := range p.Breaks {
				fmt.Fprintf(c.out, "%s has something to put right:\n", b.ID)
				list(c.out, b.Problems)
			}
		}
	}
	p, err := ask.Project(c.ctx, rest[0])
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(p)
		return fine, nil
	}
	fmt.Fprintf(c.out, "%s, in %s\n", p.Title, p.Style)
	for _, d := range p.Documents {
		wrong := ""
		if d.Problems > 0 {
			wrong = fmt.Sprintf(", %d to put right", d.Problems)
		}
		fmt.Fprintf(c.out, "  %s\t%s, revision %d%s\t%s\n", d.ID, d.Kind, d.Revision, wrong, d.About)
	}
	return fine, nil
}

func (c *command) save(args []string) (int, error) {
	base := 0
	rest, err := c.flags("save", args, -2, "<project> <file>...", func(f *flag.FlagSet) {
		f.IntVar(&base, "base", 0, "revision that this changes; leave it out for a new document")
	})
	if err != nil {
		return 0, err
	}
	if base > 0 && len(rest) > 2 {
		return 0, usage{errors.New("-base is for one file")}
	}
	worst := fine
	for _, name := range rest[1:] {
		b, err := c.file(name)
		if err != nil {
			return 0, err
		}
		var about struct{ ID string }
		if json.Unmarshal(b, &about) != nil || about.ID == "" {
			return 0, usage{fmt.Errorf("%s has no id, which is the name it is saved with", name)}
		}
		code, err := c.keep(rest[0], about.ID, api.SaveRequest{Content: b, Base: base})
		if err != nil {
			return 0, err
		}
		worst = max(worst, code)
	}
	return worst, nil
}

func (c *command) patch(args []string) (int, error) {
	base := 0
	rest, err := c.flags("patch", args, 3, "<project> <id> <file>", func(f *flag.FlagSet) {
		f.IntVar(&base, "base", 0, "revision that the patch was made for")
	})
	if err != nil {
		return 0, err
	}
	b, err := c.file(rest[2])
	if err != nil {
		return 0, err
	}
	return c.keep(rest[0], rest[1], api.SaveRequest{Patch: b, Base: base})
}

func (c *command) keep(project, id string, q api.SaveRequest) (int, error) {
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	a, err := ask.Save(c.ctx, project, id, q)
	if err != nil {
		return 0, err
	}
	return c.saved(a)
}

func (c *command) saved(a api.SaveResponse) (int, error) {
	if c.json {
		c.print(a)
	} else {
		fmt.Fprintf(c.out, "saved %s, revision %d\n", a.ID, a.Revision)
		if len(a.Placed) > 0 {
			fmt.Fprintf(c.out, "found the missing places, wide or tall, for %s\n", strings.Join(a.Placed, ", "))
		}
		if n := len(a.Problems); n > 0 {
			fmt.Fprintf(c.out, "%d to put right before it can be exported:\n", n)
		}
		list(c.out, a.Problems)
		for _, b := range a.Breaks {
			fmt.Fprintf(c.out, "%s shows this, and needs a change now:\n", b.ID)
			list(c.out, b.Problems)
		}
		if len(a.Behind) > 0 {
			fmt.Fprintf(c.out, "still on the revision they had: %s. To give one this revision: nabu project <project> -style %s\n", strings.Join(a.Behind, ", "), a.ID)
		}
	}
	if !a.OK {
		return problems, nil
	}
	return fine, nil
}

func (c *command) get(args []string) (int, error) {
	revision, all := 0, false
	rest, err := c.flags("get", args, 2, "<project> <id>", func(f *flag.FlagSet) {
		f.IntVar(&revision, "revision", 0, "an old version; 0 is the last one")
		f.BoolVar(&all, "revisions", false, "list the versions instead")
	})
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	if all {
		rs, err := ask.Revisions(c.ctx, rest[0], rest[1])
		if err != nil {
			return 0, err
		}
		return c.versions(rs)
	}
	d, err := ask.Document(c.ctx, rest[0], rest[1], revision)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(d)
		return fine, nil
	}
	c.print(d.Content)
	fmt.Fprintf(c.err, "revision %d\n", d.Revision) // not part of the document
	return fine, nil
}

func (c *command) versions(all []api.Revision) (int, error) {
	if c.json {
		c.print(all)
		return fine, nil
	}
	for _, r := range all {
		what := ""
		if r.Removed {
			what = "\tremoved"
		}
		fmt.Fprintf(c.out, "%d\t%s%s\n", r.Revision, r.Updated, what)
	}
	return fine, nil
}

// extensions says what was added to the server.
func (c *command) extensions(args []string) (int, error) {
	if _, err := c.flags("extensions", args, 0, "", nil); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	all, err := ask.Extensions(c.ctx)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(all)
		return fine, nil
	}
	if len(all) == 0 {
		fmt.Fprintln(c.out, "none. They go in the settings of the server: NABU_CONFIG")
	}
	for _, x := range all {
		fmt.Fprintf(c.out, "%s %s\t%s. %s\n", x.ID, x.Version, x.Title, x.About)
		for _, k := range x.Kinds {
			fmt.Fprintf(c.out, "  kind %s\t%s\n", k.ID, cmp.Or(k.About, k.Title))
		}
		for _, e := range x.Exports {
			fmt.Fprintf(c.out, "  export %s\t%s\n", e.ID, cmp.Or(e.About, e.Title))
		}
		for _, s := range x.Styles {
			fmt.Fprintf(c.out, "  style %s\n", s)
		}
		for _, k := range x.Kits {
			fmt.Fprintf(c.out, "  kit %s\n", k)
		}
		for _, f := range x.Figures {
			fmt.Fprintf(c.out, "  figures %s\n", f)
		}
		for _, k := range x.Checks {
			fmt.Fprintf(c.out, "  rules for %s\n", k)
		}
	}
	return fine, nil
}

func (c *command) kits(args []string) (int, error) {
	if _, err := c.flags("kits", args, 0, "", nil); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	all, err := ask.Kits(c.ctx)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(all)
		return fine, nil
	}
	for _, k := range all {
		which := fmt.Sprintf("revision %d", k.Revision)
		if k.Starter {
			which = "not installed yet"
		}
		fmt.Fprintf(c.out, "%s\tkit: %s, %s, drawn by %s. %s\n", k.ID, k.Title, which, k.Base, k.About)
	}
	return fine, nil
}

// install takes a kit from a file, from an address or from the ones that come with Nabu, and saves it. The address is
// fetched here and not by the server, which must not be made to call others.
func (c *command) install(args []string) (int, error) {
	update := false
	rest, err := c.flags("install", args, 1, "<file, https address or kit>", func(f *flag.FlagSet) {
		f.BoolVar(&update, "update", false, "put it in the place of the one that is there; projects keep the revision they have")
	})
	if err != nil {
		return 0, err
	}
	from, content := rest[0], json.RawMessage(nil)
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	switch _, missing := os.Stat(from); {
	case strings.Contains(from, "://"):
		content, err = c.fetchKit(from)
	case from == "-" || missing == nil:
		content, err = c.file(from)
	default:
		k, e := ask.Kit(c.ctx, from, 0)
		content, err = k.Content, e
	}
	if err != nil {
		return 0, err
	}
	var is struct{ ID, Base string }
	if json.Unmarshal(content, &is) != nil || is.ID == "" || is.Base == "" {
		return 0, usage{fmt.Errorf("%s is not a kit: it has no id or no base", from)}
	}
	q := api.SaveRequest{Content: content}
	if update {
		if k, err := ask.Kit(c.ctx, is.ID, 0); err == nil {
			q.Base = k.Revision
		}
	}
	a, err := ask.SaveKit(c.ctx, is.ID, q)
	var known *api.Error
	if errors.As(err, &known) && known.Status == 409 {
		return 0, fmt.Errorf("there is another kit called %s. To put this one in its place, add -update: projects keep the revision they have", is.ID)
	}
	if err != nil {
		return 0, err
	}
	return c.saved(a)
}

// fetchKit gets a kit from an address. It is only data, and the server checks it like any other.
func (c *command) fetchKit(from string) (json.RawMessage, error) {
	safe := func(r *http.Request) error {
		if r.URL.Scheme != "https" {
			return usage{errors.New("a kit comes from an address that starts with https://")}
		}
		return nil
	}
	r, err := http.NewRequestWithContext(c.ctx, http.MethodGet, from, nil)
	if err != nil {
		return nil, usage{err}
	}
	if err := safe(r); err != nil {
		return nil, err
	}
	web := http.Client{Timeout: 30 * time.Second, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if len(via) > 5 {
			return errors.New("the address keeps pointing somewhere else")
		}
		return safe(r)
	}}
	a, err := web.Do(r)
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	if a.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s answered %s", from, a.Status)
	}
	const most = 4 << 20
	b, err := io.ReadAll(io.LimitReader(a.Body, most+1))
	if err != nil {
		return nil, err
	}
	if len(b) > most {
		return nil, errors.New("that is larger than any kit")
	}
	if !json.Valid(b) {
		return nil, fmt.Errorf("%s is not JSON. If it is a page about the file, use the address of the file itself", from)
	}
	return b, nil
}

func (c *command) kit(args []string) (int, error) {
	save, patch, base, revision, all, gone := "", "", 0, 0, false, false
	rest, err := c.flags("kit", args, 1, "<kit>", func(f *flag.FlagSet) {
		f.StringVar(&save, "save", "", "file with the whole kit, to keep it instead of the one there is; without this, nabu kit prints it")
		f.StringVar(&patch, "patch", "", "file with small changes, a JSON Patch")
		f.IntVar(&base, "base", 0, "revision that you changed; leave it out for a new kit, or for a starter")
		f.IntVar(&revision, "revision", 0, "an old version; 0 is the last one")
		f.BoolVar(&all, "revisions", false, "list the versions instead")
		f.BoolVar(&gone, "remove", false, "take it away; its versions stay")
	})
	if err != nil {
		return 0, err
	}
	var q api.SaveRequest
	switch {
	case save != "" && patch != "":
		return 0, usage{errors.New("-save has the whole kit and -patch only changes: use one of them")}
	case save != "":
		q.Content, err = c.file(save)
	case patch != "":
		q.Patch, err = c.file(patch)
	}
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	switch {
	case gone:
		if err := ask.RemoveKit(c.ctx, rest[0], base); err != nil {
			return 0, err
		}
		fmt.Fprintln(c.out, "removed", rest[0])
		return fine, nil
	case save+patch != "":
		q.Base = base
		a, err := ask.SaveKit(c.ctx, rest[0], q)
		if err != nil {
			return 0, err
		}
		return c.saved(a)
	case all:
		rs, err := ask.KitRevisions(c.ctx, rest[0])
		if err != nil {
			return 0, err
		}
		return c.versions(rs)
	}
	k, err := ask.Kit(c.ctx, rest[0], revision)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(k)
		return fine, nil
	}
	c.print(k.Content)
	fmt.Fprintf(c.err, "revision %d\n", k.Revision) // not part of the kit
	return fine, nil
}

func (c *command) remove(args []string) (int, error) {
	whole, base := false, 0
	what := 2
	for _, a := range args {
		if strings.TrimLeft(a, "-") == "all" {
			what = 1
		}
	}
	rest, err := c.flags("remove", args, what, "<project> <id>, or <project> -all", func(f *flag.FlagSet) {
		f.BoolVar(&whole, "all", false, "the whole project, with every version; there is no way back")
		f.IntVar(&base, "base", 0, "revision that you saw last")
	})
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	if whole {
		if err := ask.RemoveProject(c.ctx, rest[0]); err != nil {
			return 0, err
		}
	} else if err := ask.Remove(c.ctx, rest[0], rest[1], base); err != nil {
		return 0, err
	}
	fmt.Fprintln(c.out, "removed", rest[len(rest)-1])
	return fine, nil
}

// making are the options that every way of making files has.
func making(f *flag.FlagSet, q *api.ExportRequest) {
	f.Func("of", "document, or several with commas; a material without it has everything", func(all string) error { q.Documents = strings.Split(all, ","); return nil })
	f.BoolVar(&q.Notes, "notes", false, "keep the speaker's notes, which anybody with the files can read")
	f.BoolVar(&q.Anyway, "anyway", false, "also if something has problems")
	f.StringVar(&q.Theme, "theme", "light", "of a video or a card: light or dark")
	f.BoolVar(&q.Tall, "tall", false, "a video for phones")
	f.Float64Var(&q.From, "from", 0, "first second of a video")
	f.Float64Var(&q.To, "to", 0, "last second of a video; 0 is the end")
	f.IntVar(&q.FPS, "fps", 30, "frames for each second of a video")
	f.IntVar(&q.Size, "size", 1080, "pixels on the short side of a video")
	f.Func("steps", "steps to show in a video, or stops of a deck, such as 2-5; left out, all of them", func(both string) error {
		from, to, ok := strings.Cut(both, "-")
		if !ok {
			to = from
		}
		a, err := strconv.Atoi(from)
		b, more := strconv.Atoi(to)
		q.Steps = []int{a, b}
		return errors.Join(err, more)
	})
	f.Func("sound", "what is heard in a step of a video, such as 1=hello.mp3, in MP3, WAV or Ogg; more than once for more. The step lasts what it takes", func(one string) error {
		step, path, _ := strings.Cut(one, "=")
		n, err := strconv.Atoi(step)
		if err != nil || path == "" {
			return errors.New("say the step and the file, such as 1=hello.mp3")
		}
		b, err := os.ReadFile(path)
		q.Sounds = append(q.Sounds, api.Sound{Step: n, Data: b})
		return err
	})
	f.Func("sounds", "folder with what is heard in a video: 1.mp3, 2.mp3 and so on, by step, or by stop of a deck", func(folder string) error {
		all, err := soundsIn(folder)
		q.Sounds = append(q.Sounds, all...)
		return err
	})
	f.StringVar(&q.Subtitles, "subtitles", "", "of the video of a deck, made of its notes: file, beside the video, or picture, written below the slides as well")
}

func (c *command) export(args []string) (int, error) {
	q, to := api.ExportRequest{}, ""
	rest, err := c.flags("export", args, 2, "<project> material|slides|video|card|article|all|<one of an extension>", func(f *flag.FlagSet) {
		making(f, &q)
		f.Func("article", "for article and all: the text, in Markdown", func(path string) error { b, err := os.ReadFile(path); q.Article = string(b); return err })
		f.StringVar(&to, "o", "", "folder to write to (default the name of the project, in this folder)")
	})
	if err != nil {
		return 0, err
	}
	q.Kind = rest[1]
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	e, err := ask.StartExport(c.ctx, rest[0], q)
	if err != nil {
		return 0, err
	}
	return c.finish(ask, e, cmp.Or(to, rest[0]))
}

// make is export for files that are not saved in a project.
func (c *command) make(args []string) (int, error) {
	q, to := api.FilesRequest{}, ""
	rest, err := c.flags("make", args, -2, "article|all <article.md>, or material|slides|video|card|<one of an extension> <file>...", func(f *flag.FlagSet) {
		making(f, &q.ExportRequest)
		f.StringVar(&q.Style, "style", "", "style to draw them in")
		f.StringVar(&q.Lang, "lang", "", "language of the names of parts, such as es")
		f.StringVar(&q.Title, "title", "", "title of a material")
		c.files(f, "kit", &q.Kits, "file of a kit that is not installed, which the style names; more than once for more")
		f.StringVar(&to, "o", ".", "folder to write to")
	})
	if err != nil {
		return 0, err
	}
	q.Kind = rest[0]
	files := []string{}
	for _, path := range rest[1:] {
		if !strings.EqualFold(filepath.Ext(path), ".md") {
			files = append(files, path)
			continue
		}
		if q.Article != "" {
			return 0, usage{errors.New("one article at a time")}
		}
		shown, err := c.article(path, &q)
		if err != nil {
			return 0, err
		}
		files = append(files, shown...)
	}
	for _, path := range files {
		b, style, err := c.scene(path, q.Style)
		if err != nil {
			return 0, err
		}
		q.Contents, q.Style = append(q.Contents, b), style
	}
	if q.Documents == nil && q.Article == "" && (len(q.Contents) == 1 || q.Kind == "video" || q.Kind == "slides" || q.Kind == "card") {
		q.Documents = []string{idOf(q.Contents[0])} // the others are what it uses
	}
	for i, path := range files {
		more, err := c.scenesBeside(path, q.Contents[i], q.Contents...)
		if err != nil {
			return 0, err
		}
		q.Contents = append(q.Contents, more...)
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	e, err := ask.Make(c.ctx, q)
	if err != nil {
		return 0, err
	}
	return c.finish(ask, e, to)
}

// finish waits for an export, and brings its files here.
func (c *command) finish(ask *api.Client, e api.Export, to string) (int, error) {
	var err error
	for wait, last := 100*time.Millisecond, time.Now(); e.Status == "waiting" || e.Status == "working"; {
		select {
		case <-c.ctx.Done():
			return 0, c.ctx.Err()
		case <-time.After(wait):
		}
		wait = min(2*wait, time.Second)
		if e, err = ask.Export(c.ctx, e.ID); err != nil {
			return 0, err
		}
		if time.Since(last) > 5*time.Second && e.All > 0 {
			fmt.Fprintf(c.err, "%d of %d\n", e.Done, e.All)
			last = time.Now()
		}
	}
	return c.fetch(ask, e, to)
}

// fetch brings the files of an export here.
func (c *command) fetch(ask *api.Client, e api.Export, to string) (int, error) {
	if e.Error != nil {
		return 0, e.Error
	}
	var size int64
	for _, f := range e.Files {
		if !fs.ValidPath(f.Path) {
			return 0, fmt.Errorf("the server gave a file a strange name: %q", f.Path)
		}
		b, err := ask.File(c.ctx, e.ID, f.Path)
		if err != nil {
			return 0, err
		}
		path := filepath.Join(to, filepath.FromSlash(f.Path))
		if err := errors.Join(os.MkdirAll(filepath.Dir(path), 0o755), os.WriteFile(path, b, 0o644)); err != nil {
			return 0, err
		}
		size += f.Size
	}
	if c.json {
		c.print(e)
		return fine, nil
	}
	name := to
	if len(e.Files) == 1 {
		name = filepath.Join(to, e.Files[0].Path)
	}
	fmt.Fprintf(c.out, "%s  %d files, %.1f MB\n", name, len(e.Files), float64(size)/1e6)
	if len(e.Silent) > 0 {
		fmt.Fprintf(c.out, "without a sound: %s\n", strings.Trim(strings.ReplaceAll(fmt.Sprint(e.Silent), " ", ", "), "[]"))
	}
	if e.Kind == "material" {
		fmt.Fprintf(c.out, "nabu view %s shows it\n", to)
	}
	return fine, nil
}

func (c *command) fetchLater(args []string) (int, error) {
	to := ""
	rest, err := c.flags("fetch", args, 1, "<export>", func(f *flag.FlagSet) {
		f.StringVar(&to, "o", "", "folder to write to (default the name of the project, in this folder)")
	})
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	e, err := ask.Export(c.ctx, rest[0])
	if err != nil {
		return 0, err
	}
	if e.Status == "waiting" || e.Status == "working" {
		return 0, fmt.Errorf("it is not finished: %d of %d", e.Done, e.All)
	}
	if to == "" {
		to = e.Project
	}
	return c.fetch(ask, e, to)
}

// view serves a folder to this computer only. A browser does not open modules from a file.
func (c *command) view(args []string) (int, error) {
	quiet := false
	rest, err := c.flags("view", args, 1, "<folder>", func(f *flag.FlagSet) { f.BoolVar(&quiet, "quiet", false, "don't open the browser") })
	if err != nil {
		return 0, err
	}
	if _, err := os.Stat(filepath.Join(rest[0], "material.json")); err != nil {
		return 0, usage{fmt.Errorf("%s is not a material: it has no material.json", rest[0])}
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return 0, err
	}
	at := "http://" + l.Addr().String()
	fmt.Fprintf(c.out, "%s\nCtrl+C stops it\n", at)
	if !quiet {
		browse(at)
	}
	s := &http.Server{Handler: http.FileServer(http.Dir(rest[0])), ReadHeaderTimeout: 5 * time.Second}
	go func() { <-c.ctx.Done(); s.Close() }()
	if err := s.Serve(l); !errors.Is(err, http.ErrServerClosed) {
		return 0, err
	}
	return fine, nil
}

func browse(at string) {
	if open := map[string]string{"darwin": "open", "linux": "xdg-open", "windows": "explorer"}[runtime.GOOS]; open != "" {
		exec.Command(open, at).Start()
	}
}

// catalogue opens the page to look at what a server has. The address works for a few minutes, and the browser goes on from there.
func (c *command) catalogue(args []string) (int, error) {
	quiet := false
	if _, err := c.flags("catalogue", args, 0, "", func(f *flag.FlagSet) { f.BoolVar(&quiet, "quiet", false, "don't open the browser") }); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	h, err := ask.Health(c.ctx)
	if err != nil {
		return 0, err
	}
	if !h.Catalogue {
		return 0, errors.New("this server has no catalogue: it is an old one, or was started with -catalogue=false")
	}
	base, room, _ := strings.Cut(strings.TrimSuffix(ask.Base, "/"), "/workspaces/")
	at := base + "/catalogue/?key=" + api.CatalogueKey(ask.Token, time.Now().Add(5*time.Minute))
	if room != "" {
		at += "#/" + room
	}
	fmt.Fprintln(c.out, at)
	if !quiet {
		browse(at)
	}
	return fine, nil
}
