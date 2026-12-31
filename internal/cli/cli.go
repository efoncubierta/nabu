// Package cli is the nabu command. Each command is one request to the API.
package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/local"
	"github.com/efoncubierta/nabu/internal/mcpserver"
	"github.com/efoncubierta/nabu/internal/pictures"
)

const help = `nabu: explain things with pictures, step by step, from a scene in JSON.

  nabu new <folder>                 a talk to begin with: change its words, and make it

  nabu styles                       the styles there are, which is how things look
  nabu style <style>                its parts, arrows and colours; -for scene|board|deck|kit adds how to write one
  nabu figures                      the sets of figures there are: drawings that know their values, such as a fraction
  nabu extensions                   what was added to this server: kinds of document, exports, kits, styles, figures and rules
  nabu schema <style> <kind>        the format of a scene, board, deck or kit, as JSON Schema
  nabu check <file>                 what is wrong with a scene; -fix writes back small changes that clear it
  nabu render <file>                a picture; -all for every step, -tall for upright screens, -format outline for words

  nabu make all <article.md>        a page to read with its drawings, and the slides, the videos and the picture to share of its talk
  nabu make <kind> <file>...        an article, a material, slides, a video or a card from files, without saving anything; -of says which file to make it of

  nabu kits                         the kits there are: parts and colours that go on a style, as data
  nabu install <kit>                add one, from a file, an https address or the ones that come with Nabu; -update replaces it
  nabu kit <kit>                    print one; -save <file> puts a file in its place, and -patch <file> changes it, with -base; -revisions lists its versions

  nabu projects                     the projects there are
  nabu project <project>            what is in one; -style makes it, -title and -lang change it
  nabu save <project> <file>...     save scenes, boards or decks; -base says which revision it changes
  nabu patch <project> <id> <file>  save small changes, a JSON Patch; it needs -base too
  nabu get <project> <id>           print it; -revision for an old one, -revisions for the list
  nabu remove <project> [<id>]      take a document away, or with -all the whole project
  nabu export <project> material    files for any web page; slides, video and those of extensions need -of <id>
  nabu fetch <export>               the files of an export that was started somewhere else
  nabu view <folder>                look at a material in a browser

  nabu catalogue                    look at everything in the server in a browser: styles, kits, and the projects of every workspace

  nabu mcp                          the same as MCP tools, over standard input and output
  nabu serve                        run the server in this terminal
  nabu version

<file> can be - for standard input. check and render also take a saved document: -in <project> <id>, or the name of a kit. The style is -style, or "pack" in the nearest project.json.
A style can have kits on it: clean,software,business. A kit alone uses the style it was made with. Sets of figures go there too: clean,maths.
style, check, render and make take kits that are not installed with -kit <file>. A deck finds its scenes in the files beside it, or in a folder called scenes; -use <file> gives check and render another.
Every command takes -json for the answer of the API as it is, and -h for its options.
Without NABU_URL, a server for this folder starts by itself, and stops after ten minutes without work.
NABU_WORKSPACE says in which workspace of the server to work. Without it, the default one.

Exit codes: 0 fine, 1 the scene has problems, 2 the command is wrong, 3 something failed.
`

// The exit codes.
const (
	fine = iota
	problems
	wrong
	failed
)

type usage struct{ error }

type command struct {
	ctx     context.Context
	in      io.Reader
	out     io.Writer
	err     io.Writer
	version string
	json    bool
}

// Run does one command and gives the exit code.
func Run(ctx context.Context, version string, args []string, in io.Reader, out, errs io.Writer) int {
	c := &command{ctx: ctx, in: in, out: out, err: errs, version: version}
	if len(args) == 0 || args[0] == "help" || args[0] == "-h" || args[0] == "--help" {
		fmt.Fprint(out, help)
		return fine
	}
	do := map[string]func([]string) (int, error){
		"new": c.start, "styles": c.styles, "style": c.style, "figures": c.figures, "schema": c.schema, "kits": c.kits, "extensions": c.extensions, "install": c.install, "kit": c.kit, "check": c.check, "render": c.render, "make": c.make, "mcp": c.mcp, "serve": c.serve,
		"projects": c.projects, "project": c.project, "save": c.save, "patch": c.patch, "get": c.get, "remove": c.remove, "export": c.export, "fetch": c.fetchLater, "view": c.view, "catalogue": c.catalogue,
		"version": func([]string) (int, error) { fmt.Fprintln(out, "nabu", version); return fine, nil },
	}[args[0]]
	if do == nil {
		fmt.Fprintf(errs, "nabu: there is no command called %s\n\n%s", args[0], help)
		return wrong
	}
	code, err := do(args[1:])
	if err == nil {
		return code
	}
	if errors.Is(err, flag.ErrHelp) {
		return fine
	}
	var known *api.Error
	if errors.As(err, &known) {
		if c.json {
			c.print(map[string]any{"error": known})
		} else {
			fmt.Fprintln(errs, "nabu:", known.Message)
			if known.Code == "no-style" {
				fmt.Fprintln(errs, "Say it with -style clean, or begin with nabu new, which makes a folder that has one.")
			}
			list(errs, known.Problems)
		}
		switch {
		case len(known.Problems) > 0:
			return problems
		case known.Status == 400 || known.Status == 404 || known.Status == 409:
			return wrong
		}
		return failed
	}
	fmt.Fprintln(errs, "nabu:", err)
	if errors.As(err, new(usage)) {
		return wrong
	}
	return failed
}

// flags reads options before or after the other words, and wants a number of those.
func (c *command) flags(name string, args []string, words int, what string, add func(*flag.FlagSet)) ([]string, error) {
	f := flag.NewFlagSet("nabu "+name, flag.ContinueOnError)
	f.SetOutput(c.err)
	f.BoolVar(&c.json, "json", false, "print the answer of the API as it is")
	if add != nil {
		add(f)
	}
	f.Usage = func() { fmt.Fprintf(c.err, "usage: nabu %s %s\n", name, what); f.PrintDefaults() }
	var rest []string
	for {
		if err := f.Parse(args); err != nil {
			if errors.Is(err, flag.ErrHelp) {
				return nil, err
			}
			return nil, usage{errors.New("see nabu " + name + " -h")}
		}
		if f.NArg() == 0 {
			break
		}
		rest, args = append(rest, f.Arg(0)), f.Args()[1:]
	}
	if words < 0 && len(rest) >= -words { // that many or more
		return rest, nil
	}
	if len(rest) != words {
		return nil, usage{fmt.Errorf("usage: nabu %s %s", name, what)}
	}
	return rest, nil
}

func (c *command) print(v any) {
	e := json.NewEncoder(c.out)
	e.SetEscapeHTML(false)
	e.SetIndent("", "  ")
	e.Encode(v)
}

func (c *command) styles(args []string) (int, error) {
	if _, err := c.flags("styles", args, 0, "", nil); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	all, err := ask.Styles(c.ctx)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(all)
		return fine, nil
	}
	for _, s := range all {
		what, where := "style", "in this folder"
		if s.Base != "" {
			what, where = "kit", "drawn by "+s.Base
		}
		if s.BuiltIn {
			where += ", comes with Nabu"
		}
		fmt.Fprintf(c.out, "%s\t%s: %s, %s. %s\n", s.Name, what, s.Title, strings.TrimPrefix(where, "in this folder, "), s.About)
	}
	return fine, nil
}

func (c *command) figures(args []string) (int, error) {
	if _, err := c.flags("figures", args, 0, "", nil); err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	all, err := ask.Figures(c.ctx)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(all)
		return fine, nil
	}
	for _, s := range all {
		fmt.Fprintf(c.out, "%s\t%s. %s\n", s.Name, s.Title, s.About)
		for _, f := range slices.Sorted(maps.Keys(s.Figures)) {
			fmt.Fprintf(c.out, "  %s\t%s\n", f, s.Figures[f])
		}
	}
	return fine, nil
}

func (c *command) style(args []string) (int, error) {
	kind, lang, kits := "", "", []json.RawMessage{}
	rest, err := c.flags("style", args, 1, "<style>", func(f *flag.FlagSet) {
		f.StringVar(&kind, "for", "", "scene, board, deck or kit, or a kind that an extension brings: how to write one, and an example")
		f.StringVar(&lang, "lang", "", "language of the names of its parts, such as es")
		c.files(f, "kit", &kits, "file of a kit that is not installed, which the style names; more than once for more")
	})
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	raw, err := ask.Describe(c.ctx, api.StyleRequest{Style: rest[0], For: kind, Lang: lang, Kits: kits})
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(raw)
		return fine, nil
	}
	var s struct {
		Title, Guide, How string
		Sections          []struct{ Section, Title, About string }
		Parts             []struct{ Kind, Name, Role, Use, Section string }
		Arrows            []struct{ Kind, Name string }
		Roles             []struct{ Role, Use string }
		Views             []struct {
			View        string
			Backgrounds []string
		}
		Backgrounds []struct{ Background, Use string }
		Figures     []struct{ Figure, Use, Set string }
		Sets        []struct {
			Set, Title string
			Figures    []string
		}
		Example json.RawMessage
	}
	if err := json.Unmarshal(raw, &s); err != nil {
		return 0, err
	}
	fmt.Fprintf(c.out, "%s\n\nParts (kind, name, colour role, when to use it)\n", s.Title)
	parts := func(section string) {
		for _, p := range s.Parts {
			if p.Section == section {
				fmt.Fprintf(c.out, "  %s\t%s\t%s\t%s\n", p.Kind, p.Name, p.Role, p.Use)
			}
		}
	}
	for _, x := range s.Sections {
		fmt.Fprintf(c.out, "\n%s: %s\n", x.Title, x.About)
		parts(x.Section)
	}
	if len(s.Sections) > 0 {
		fmt.Fprintln(c.out, "\nIn every subject")
	}
	parts("")
	fmt.Fprintln(c.out, "\nArrows (kind, name)")
	for _, a := range s.Arrows {
		fmt.Fprintf(c.out, "  %s\t%s\n", a.Kind, a.Name)
	}
	fmt.Fprintln(c.out, "\nColour roles")
	for _, r := range s.Roles {
		fmt.Fprintf(c.out, "  %s\t%s\n", r.Role, r.Use)
	}
	fmt.Fprintln(c.out, "\nViews and backgrounds")
	for _, v := range s.Views {
		fmt.Fprintf(c.out, "  %s\t%s\n", v.View, strings.Join(v.Backgrounds, ", "))
	}
	if len(s.Backgrounds) > 0 {
		fmt.Fprintln(c.out, "\nBackgrounds of the kits (when to use them)")
	}
	for _, b := range s.Backgrounds {
		fmt.Fprintf(c.out, "  %s\t%s\n", b.Background, b.Use)
	}
	if len(s.Figures) > 0 {
		fmt.Fprintln(c.out, "\nFigures, for boards (what each is for)")
	}
	for _, f := range s.Figures {
		fmt.Fprintf(c.out, "  %s\t%s\n", f.Figure, f.Use)
	}
	if len(s.Sets) > 0 {
		fmt.Fprintln(c.out, "\nSets of figures to ask for, after the style")
	}
	for _, x := range s.Sets {
		fmt.Fprintf(c.out, "  %s\t%s\n", x.Set, strings.Join(x.Figures, ", "))
	}
	if s.How != "" {
		fmt.Fprintf(c.out, "\n%s", s.How)
	}
	if s.Example != nil {
		fmt.Fprintln(c.out, "\nExample")
		c.print(s.Example)
	}
	if kind == "" {
		fmt.Fprintf(c.out, "\n%s", s.Guide)
	}
	return fine, nil
}

func (c *command) schema(args []string) (int, error) {
	rest, err := c.flags("schema", args, 2, "<style> scene|board|deck|kit", nil)
	if err != nil {
		return 0, err
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	raw, err := ask.Schema(c.ctx, rest[0], rest[1])
	if err == nil {
		c.print(raw)
	}
	return fine, err
}

// files is an option that takes a file with JSON, and can be there more than once.
func (c *command) files(f *flag.FlagSet, name string, into *[]json.RawMessage, about string) {
	f.Func(name, about, func(path string) error {
		b, err := c.file(path)
		*into = append(*into, b)
		return err
	})
}

// with are the options for what belongs to a scene and is not saved.
func (c *command) with(f *flag.FlagSet, w *api.Which) {
	c.files(f, "kit", &w.Kits, "file of a kit that is not installed, which the style names; more than once for more")
	c.files(f, "use", &w.Uses, "file of a document that this one uses, such as a scene of a deck; more than once for more")
}

// file reads a file with JSON. The pictures that a deck names are read with it.
func (c *command) file(path string) (json.RawMessage, error) {
	var b []byte
	var err error
	if path == "-" {
		b, err = io.ReadAll(c.in)
	} else {
		b, err = os.ReadFile(path)
	}
	if err != nil {
		return nil, usage{err}
	}
	var there any
	if err := json.Unmarshal(b, &there); err != nil {
		var at *json.SyntaxError
		if errors.As(err, &at) {
			err = fmt.Errorf("%w, in line %d", err, 1+strings.Count(string(b[:min(int(at.Offset), len(b))]), "\n"))
		}
		return nil, usage{fmt.Errorf("%s is not JSON: %w", path, err)}
	}
	folder := ""
	if path != "-" {
		folder = filepath.Dir(path)
	}
	if b, err = pictures.Inline(b, folder); err != nil {
		return nil, usage{err}
	}
	return b, nil
}

// which is a file, or a document of a project. The style of a file is looked for if none was given.
// kitName is what a kit can be called, which no file with an ending is.
var kitName = regexp.MustCompile(`^[a-z0-9][a-z0-9-]*$`)

func (c *command) which(name, style, project string) (api.Which, error) {
	if _, err := os.Stat(name); project != "" && (name == "-" || err == nil && strings.HasSuffix(name, ".json")) {
		b, err := c.file(name) // a file, looked at as if it was in the project
		return api.Which{Project: project, Scene: b, Style: style}, err
	}
	if project != "" {
		return api.Which{Project: project, Document: name, Style: style}, nil
	}
	if _, err := os.Stat(name); err != nil && name != "-" && kitName.MatchString(name) {
		return api.Which{Kit: name, Style: style}, nil
	}
	b, style, err := c.scene(name, style)
	return api.Which{Scene: b, Style: style}, err
}

func (c *command) scene(path, style string) (json.RawMessage, string, error) {
	b, err := c.file(path)
	if err == nil && style == "" {
		style, err = styleOf(path)
	}
	return b, style, err
}

// styleOf is what the project around a file is drawn in, or nothing.
func styleOf(path string) (string, error) {
	folder := "."
	if path != "-" {
		folder = filepath.Dir(path)
	}
	folder, err := filepath.Abs(folder)
	if err != nil {
		return "", err
	}
	for {
		var about struct{ Pack string }
		if p, err := os.ReadFile(filepath.Join(folder, "project.json")); err == nil && json.Unmarshal(p, &about) == nil && about.Pack != "" {
			return filepath.Base(about.Pack), nil
		}
		up := filepath.Dir(folder)
		if up == folder {
			return "", nil // the server answers with the ones there are
		}
		folder = up
	}
}

func (c *command) check(args []string) (int, error) {
	style, in, fix, with := "", "", false, api.Which{}
	rest, err := c.flags("check", args, 1, "<file, id or kit>", func(f *flag.FlagSet) {
		f.StringVar(&style, "style", "", "style to check it in")
		f.StringVar(&in, "in", "", "project that the document is in, or that a file is meant for")
		c.with(f, &with)
		f.BoolVar(&fix, "fix", false, "write the file again with the changes that work; - writes it to standard output")
	})
	if err != nil {
		return 0, err
	}
	which, err := c.which(rest[0], style, in)
	if err != nil {
		return 0, err
	}
	which.Kits, which.Uses = with.Kits, with.Uses
	if which.Scene != nil && in == "" {
		more, err := c.scenesBeside(rest[0], which.Scene, which.Uses...)
		if err != nil {
			return 0, err
		}
		which.Uses = append(which.Uses, more...)
	}
	if fix && which.Document != "" {
		return 0, usage{errors.New("-fix changes a file. For a saved document, use the fix that -json shows with nabu patch")}
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	a, err := ask.Check(c.ctx, api.CheckRequest{Which: which, Fix: fix})
	if err != nil {
		return 0, err
	}
	if fix && (len(a.Fix) > 0 || a.Upgraded > 0) {
		var b bytes.Buffer
		if err := json.Indent(&b, a.Scene, "", "  "); err != nil {
			return 0, err
		}
		b.WriteByte('\n')
		if rest[0] == "-" {
			_, err = c.out.Write(b.Bytes())
		} else {
			err = os.WriteFile(rest[0], b.Bytes(), 0o644)
		}
		if err != nil {
			return 0, err
		}
	}
	if a.Upgraded > 0 && !c.json && !(fix && rest[0] == "-") {
		how := "it works, and nabu check -fix writes it in the newest one"
		if fix {
			how = "the file has the newest one now"
		}
		fmt.Fprintf(c.out, "it was written in format %d; %s\n", a.Upgraded, how)
	}
	if len(a.Placed) > 0 && !c.json && !(fix && rest[0] == "-") {
		how := "nabu check -fix writes them down, and saving does too"
		if fix {
			how = "they are in the file now"
		}
		fmt.Fprintf(c.out, "found the missing places, wide or tall, for %s; %s\n", strings.Join(a.Placed, ", "), how)
	}
	switch {
	case c.json:
		c.print(a)
	case a.OK:
		fmt.Fprintln(c.out, "no problems")
	default:
		w := c.out
		if fix && rest[0] == "-" {
			w = c.err // standard output has the scene
		}
		show := a.Problems
		if fix {
			show = slices.DeleteFunc(slices.Clone(show), func(p api.Problem) bool { return p.Fixed })
		}
		list(w, show)
		if n := len(a.Problems) - a.Left; which.Document != "" && n > 0 {
			b, _ := json.Marshal(a.Fix)
			fmt.Fprintf(w, "this patch clears %d of %d: %s\n", n, len(a.Problems), b)
		} else if fix && n > 0 {
			fmt.Fprintf(w, "fixed %d, %d left\n", n, a.Left)
		} else if n > 0 {
			fmt.Fprintf(w, "nabu check -fix clears %d of %d, by moving names and labels\n", n, len(a.Problems))
		}
	}
	if fix {
		a.OK = a.Left == 0
	}
	if !a.OK {
		return problems, nil
	}
	return fine, nil
}

func list(w io.Writer, all []api.Problem) {
	for _, p := range all {
		at := ""
		if p.Where != nil {
			if p.Where.Layout != "" {
				at = p.Where.Layout + ", "
			}
			at += "step " + strings.Trim(strings.ReplaceAll(fmt.Sprint(p.Where.Steps), " ", ", "), "[]")
			if p.Where.With != "" {
				at += " with " + p.Where.With
			}
			at += ": "
		}
		fmt.Fprintf(w, "%s%s  [%s]\n", at, p.Message, strings.TrimSpace(p.Code+" "+p.Path))
	}
}

func (c *command) render(args []string) (int, error) {
	q, style, in, to, lang, with := api.RenderRequest{}, "", "", "", "", api.Which{}
	rest, err := c.flags("render", args, 1, "<file, id or kit>", func(f *flag.FlagSet) {
		f.StringVar(&style, "style", "", "style to draw it in")
		f.StringVar(&lang, "lang", "", "language of the names of parts, such as es; a project has its own")
		f.StringVar(&in, "in", "", "project that the document is in, or that a file is meant for")
		c.with(f, &with)
		f.StringVar(&q.Format, "format", "png", "png, svg or outline")
		f.IntVar(&q.Step, "step", 0, "step to draw, from 1; 0 is the last")
		f.BoolVar(&q.All, "all", false, "every step on one sheet")
		f.BoolVar(&q.Tall, "tall", false, "the version for phones")
		f.BoolVar(&q.Caption, "caption", false, "keep the caption and the full frame")
		f.StringVar(&q.Theme, "theme", "light", "light or dark")
		f.BoolVar(&q.Grey, "grey", false, "without colour, to see what is only told by it")
		f.Float64Var(&q.Scale, "scale", 1, "pixels for each pixel of the drawing, up to 4")
		f.StringVar(&to, "o", "", "file to write, or - for standard output (default the name of the scene, in this folder)")
	})
	if err != nil {
		return 0, err
	}
	if q.Which, err = c.which(rest[0], style, in); err != nil {
		return 0, err
	}
	q.Lang, q.Kits, q.Uses = lang, with.Kits, with.Uses
	if q.Scene != nil && in == "" {
		more, err := c.scenesBeside(rest[0], q.Scene, q.Uses...)
		if err != nil {
			return 0, err
		}
		q.Uses = append(q.Uses, more...)
	}
	ask, err := local.Connect(c.ctx)
	if err != nil {
		return 0, err
	}
	a, err := ask.Render(c.ctx, q)
	if err != nil {
		return 0, err
	}
	if c.json {
		c.print(a)
		return fine, nil
	}
	if a.Outline != nil {
		c.print(a.Outline)
		return fine, nil
	}
	if to == "-" {
		_, err := c.out.Write(a.Data)
		return fine, err
	}
	if to == "" {
		to = "scene"
		if rest[0] != "-" {
			to = strings.TrimSuffix(filepath.Base(rest[0]), filepath.Ext(rest[0]))
		}
		to += "." + map[string]string{"image/png": "png", "image/svg+xml": "svg"}[a.Mime]
	}
	if err := os.WriteFile(to, a.Data, 0o644); err != nil {
		return 0, err
	}
	fmt.Fprintf(c.out, "%s  %d by %d\nalt: %s\n", to, a.Width, a.Height, a.Alt)
	return fine, nil
}

func (c *command) mcp(args []string) (int, error) {
	if _, err := c.flags("mcp", args, 0, "", nil); err != nil {
		return 0, err
	}
	return fine, mcpserver.Stdio(c.ctx, local.Connect, c.version)
}

func (c *command) serve(args []string) (int, error) {
	program, err := local.Program()
	if err != nil {
		return 0, err
	}
	cmd := exec.CommandContext(c.ctx, program, args...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = c.in, c.out, c.err
	cmd.Cancel = func() error { return cmd.Process.Signal(os.Interrupt) }
	return fine, cmd.Run()
}
