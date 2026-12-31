// Package mcpserver offers Nabu's API as MCP tools. It holds no rules: each tool is one request.
package mcpserver

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/pictures"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// Connect gives a client. It is called for each tool call, because a local server stops when nobody uses it.
type Connect func(context.Context) (*api.Client, error)

const about = `Nabu makes diagrams, maths and talks that explain something step by step, from JSON.
Work like this: describe_style (with for: scene, board or deck) shows what you can use and an example. Write the scene. You can leave out where the parts go: Nabu finds places, and saving writes them down. check says what is wrong, often with a fix: a JSON Patch that was tried and works. render lets you see it: ask for all steps, and look at the tall version too, which is for phones and tablets held upright. Go on until check is clean and the picture explains the idea.
If the style has no part for what you need, look at the kits first, which go on any style: clean,software. If none has it, make one: a kit is parts and colours as data. describe_style with for: kit shows how, render draws all of it, and write with kit saves it. A project has one revision of its kit, and gets a later one only when you set its style again.
For something that has a value, such as a fraction, there may be a figure, which draws and describes itself. Figures come in sets that go after the style too: clean,maths. describe_style says which ones the style has, and which sets there are.
The names of parts come in the language of the project; write everything else in that language too.
Save with write, in a project, and change small things with a patch. check and render can take a saved document by its project and document, so you don't send it again. export makes files for a web page, slides or a video.
A deck can show photos and screenshots: write the name of a file, and it is read from the folder this server was started in. When you read a deck again, each picture is only a short mark: leave it as it is, and it stays, also when you check the deck, give the picture another name or save the deck as another one.
Whoever runs the server may have added to it: read with extensions says what. Its kinds of document are written, checked and saved like the others, and describe_style with for: <kind> shows how. Its exports are made with export.`

type styleInput struct {
	Style string           `json:"style,omitempty" jsonschema:"name of the style; leave it out for a list"`
	For   string           `json:"for,omitempty" jsonschema:"scene (parts and arrows), board (maths), deck (a talk) or kit (parts and colours of your own), or a kind that an extension brings: adds how to write one and an example"`
	Lang  string           `json:"lang,omitempty" jsonschema:"language of the names of its parts, such as es"`
	Kits  []map[string]any `json:"kits,omitempty" jsonschema:"whole kits that the style names and that are not saved"`
}
type whichInput struct {
	Style    string           `json:"style,omitempty" jsonschema:"name of the style, for a scene that is not in a project"`
	Scene    map[string]any   `json:"scene,omitempty" jsonschema:"the whole scene, board, deck, kit or document of an extension, if it is not saved"`
	Lang     string           `json:"lang,omitempty" jsonschema:"language of the names of parts, for a scene that is not in a project"`
	Project  string           `json:"project,omitempty" jsonschema:"project of a saved document"`
	Document string           `json:"document,omitempty" jsonschema:"id of a saved document, instead of scene"`
	Kit      string           `json:"kit,omitempty" jsonschema:"id of a kit, to look at all its parts, instead of a scene"`
	Kits     []map[string]any `json:"kits,omitempty" jsonschema:"whole kits that the style names and that are not saved"`
	Uses     []map[string]any `json:"uses,omitempty" jsonschema:"whole documents that the scene uses and that are not saved, such as the scenes of a deck"`
}
type checkInput struct {
	whichInput
	Fix bool `json:"fix,omitempty" jsonschema:"send back the scene with the fix in it"`
}
type renderInput struct {
	whichInput
	Format  string `json:"format,omitempty" jsonschema:"png (default), svg, or outline for what is on screen at each step in words"`
	Step    int    `json:"step,omitempty" jsonschema:"step to draw, from 1; left out, the last one"`
	All     bool   `json:"all,omitempty" jsonschema:"every step on one sheet"`
	Tall    bool   `json:"tall,omitempty" jsonschema:"the version for upright screens"`
	Caption bool   `json:"caption,omitempty" jsonschema:"keep the caption"`
	Dark    bool   `json:"dark,omitempty" jsonschema:"the dark theme"`
	Grey    bool   `json:"grey,omitempty" jsonschema:"without colour, to see what is only told by it"`
}

type readInput struct {
	Project    string `json:"project,omitempty" jsonschema:"leave it out for the list of projects"`
	Document   string `json:"document,omitempty" jsonschema:"leave it out for what is in the project"`
	Revision   int    `json:"revision,omitempty" jsonschema:"an old version; left out, the last one"`
	Revisions  bool   `json:"revisions,omitempty" jsonschema:"the list of versions, without contents"`
	Kit        string `json:"kit,omitempty" jsonschema:"id of a kit, instead of a project; * is the list of kits"`
	Extensions bool   `json:"extensions,omitempty" jsonschema:"what was added to this server: kinds of document, exports, kits, styles, figures and rules"`
}
type writeInput struct {
	Project  string         `json:"project,omitempty" jsonschema:"small letters, numbers and dashes"`
	Kit      string         `json:"kit,omitempty" jsonschema:"id of a kit, instead of a project: saves content or patch in it"`
	Style    string         `json:"style,omitempty" jsonschema:"without a document: makes the project with this style, or changes it. Kits and sets of figures go after it, with commas: clean,software,maths. It takes the last revision of each"`
	Title    string         `json:"title,omitempty" jsonschema:"title of the project"`
	Lang     string         `json:"lang,omitempty" jsonschema:"language code of the project: en, es, fr, it, de, pt or another"`
	Document string         `json:"document,omitempty" jsonschema:"id, the same as in the content, such as water/the-water-cycle"`
	Content  map[string]any `json:"content,omitempty" jsonschema:"the whole scene, board, deck or kit, or a document of an extension"`
	Patch    []any          `json:"patch,omitempty" jsonschema:"or only the changes: a JSON Patch (RFC 6902)"`
	Base     int            `json:"base,omitempty" jsonschema:"the revision you changed; leave it out only for a new document or kit, or for a starter kit"`
	Remove   bool           `json:"remove,omitempty" jsonschema:"take the document or the kit away; its versions stay"`
}
type exportInput struct {
	Export    string           `json:"export,omitempty" jsonschema:"id of an export you started: says how it is going"`
	Project   string           `json:"project,omitempty"`
	Style     string           `json:"style,omitempty" jsonschema:"for contents, instead of a project"`
	Contents  []map[string]any `json:"contents,omitempty" jsonschema:"whole documents that are not saved, with those they use, instead of a project"`
	Kits      []map[string]any `json:"kits,omitempty" jsonschema:"whole kits that the style names and that are not saved"`
	Kind      string           `json:"kind,omitempty" jsonschema:"material (files that any web page can show), slides (a deck in one file) or video (MP4, of a scene, a board or a whole deck), card (the first slide of a deck, as a picture to share), article (a page to read, with its drawings), all (an article with the slides, the videos and the card of its talk), or one that an extension brings"`
	Article   string           `json:"article,omitempty" jsonschema:"for article and all: a text in Markdown. It begins with # and its title. A line with only ![What it shows](the-id-of-a-scene) is a drawing there, and [^a] is a note that is written at the end as [^a]: its source. For all, the text begins with ---, title: its title, talk: the id of a deck, and ---"`
	Documents []string         `json:"documents,omitempty" jsonschema:"a material without them has everything; the others need one"`
	Notes     bool             `json:"notes,omitempty" jsonschema:"keep the speaker's notes"`
	Tall      bool             `json:"tall,omitempty" jsonschema:"video for phones"`
	Dark      bool             `json:"dark,omitempty" jsonschema:"video in the dark theme"`
	Steps     []int            `json:"steps,omitempty" jsonschema:"video of some steps only, or stops of a deck: the first and the last, counting from 1"`
	Sounds    []soundInput     `json:"sounds,omitempty" jsonschema:"video that is heard: a file for each step or each stop of a deck, or for some. It lasts what it takes to hear it. A stop without one lasts what it takes to say its notes"`
	Subtitles string           `json:"subtitles,omitempty" jsonschema:"of the video of a deck, made of its notes, which anybody can then read: file, a .vtt beside the video, or picture, written below the slides as well"`
}
type soundInput struct {
	Step int    `json:"step" jsonschema:"counting from 1"`
	File string `json:"file" jsonschema:"MP3, WAV or Ogg, in the folder of this server"`
}

// hear reads the sounds of a video from the folder, and from nowhere else.
func hear(folder string, all []soundInput) (out []api.Sound, err error) {
	if len(all) == 0 {
		return nil, nil
	}
	if folder == "" {
		return nil, &api.Error{Status: 400, Code: "bad-sound", Message: "a sound is a file, and over this connection there is no folder to read it from: use nabu mcp on the computer that has it, or the command"}
	}
	root, err := os.OpenRoot(folder) // it doesn't follow a link that leads out of it
	if err != nil {
		return nil, err
	}
	defer root.Close()
	for _, s := range all {
		no := func(why string) error {
			return &api.Error{Status: 400, Code: "bad-sound", Message: fmt.Sprintf("the sound of step %d: %s %s", s.Step, s.File, why)}
		}
		about, err := root.Stat(filepath.FromSlash(s.File))
		if err != nil || !about.Mode().IsRegular() {
			return nil, no("is not a file in the folder")
		}
		if about.Size() > 10<<20 {
			return nil, no("has more than 10 MB")
		}
		b, err := root.ReadFile(filepath.FromSlash(s.File))
		if err != nil {
			return nil, no("can't be read")
		}
		out = append(out, api.Sound{Step: s.Step, Data: b})
	}
	return out, nil
}

func (w whichInput) which(d docs) (q api.Which, err error) {
	q = api.Which{Style: w.Style, Project: w.Project, Document: w.Document, Kit: w.Kit, Lang: w.Lang}
	if w.Scene != nil {
		q.Scene, err = d.whole(w.Scene)
	}
	var more error
	q.Kits, more = d.raw(w.Kits)
	err = errors.Join(err, more)
	q.Uses, more = d.raw(w.Uses)
	return q, errors.Join(err, more)
}

// docs is how what an agent sends becomes a document: the files it names are read from folder, and the marks of pictures from what is saved.
type docs struct {
	ctx    context.Context
	c      *api.Client
	folder string
}

// whole is a document, or a patch, as it is sent, with its pictures.
func (d docs) whole(sent any) (json.RawMessage, error) {
	b, err := json.Marshal(sent)
	if err == nil {
		b, err = pictures.Inline(b, d.folder)
	}
	if err == nil {
		b, err = pictures.Restore(b, func(project, document string, revision int) (json.RawMessage, error) {
			there, err := d.c.Document(d.ctx, project, document, revision)
			return there.Content, err
		})
	}
	if err != nil {
		return nil, &api.Error{Status: 400, Code: "no-picture", Message: err.Error()}
	}
	return b, nil
}

func (d docs) raw(all []map[string]any) (out []json.RawMessage, err error) {
	for _, one := range all {
		b, err := d.whole(one)
		if err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, nil
}

// New makes the MCP server. The files that a deck names are read from folder. Without one, as on a server for many, none is.
func New(connect Connect, version, folder string) *mcp.Server {
	s := mcp.NewServer(&mcp.Implementation{Name: "nabu", Title: "Nabu", Version: version}, &mcp.ServerOptions{Instructions: about})
	reads := &mcp.ToolAnnotations{ReadOnlyHint: true, IdempotentHint: true}

	mcp.AddTool(s, &mcp.Tool{Name: "describe_style", Annotations: reads, Description: "What there is to draw with: the parts, arrows and colours of a style and when to use each. Without a style, the list of styles and kits. A style can have kits and sets of figures on it, such as clean,software,maths."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in styleInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				if in.Style == "" {
					return c.Styles(ctx)
				}
				q := api.StyleRequest{Style: in.Style, For: in.For, Lang: in.Lang}
				var err error
				if q.Kits, err = (docs{ctx, c, folder}).raw(in.Kits); err != nil {
					return nil, err
				}
				return c.Describe(ctx, q)
			})
		})
	mcp.AddTool(s, &mcp.Tool{Name: "check", Annotations: reads, Description: "Finds everything wrong with a scene or board, wide and tall, at every step. If small moves can clear some of it, `fix` is a JSON Patch that was tried, and `left` is what stays. Something written in an older format comes back in the newest one as `scene`, and the patch is for that."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in checkInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				w, err := in.which(docs{ctx, c, folder})
				if err != nil {
					return nil, err
				}
				return c.Check(ctx, api.CheckRequest{Which: w, Fix: in.Fix})
			})
		})
	mcp.AddTool(s, &mcp.Tool{Name: "render", Annotations: reads, Description: "Draws a scene, a board or a kit and gives you the picture, or an outline in words."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in renderInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				w, err := in.which(docs{ctx, c, folder})
				if err != nil {
					return nil, err
				}
				q := api.RenderRequest{Which: w, Format: in.Format, Step: in.Step, All: in.All, Tall: in.Tall, Caption: in.Caption, Grey: in.Grey, Theme: "light", Scale: 1}
				if in.Format == "" {
					q.Format = "png"
				}
				if in.Dark {
					q.Theme = "dark"
				}
				a, err := c.Render(ctx, q)
				if err != nil {
					return nil, err
				}
				if a.Outline != nil {
					return a.Outline, nil
				}
				return a, nil
			})
		})
	mcp.AddTool(s, &mcp.Tool{Name: "read", Annotations: reads, Description: "What is saved: the projects, what is in one, or a document with its revision. Also the kits, and what was added to this server."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in readInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				switch {
				case in.Extensions:
					return c.Extensions(ctx)
				case in.Kit == "*":
					return c.Kits(ctx)
				case in.Kit != "" && in.Revisions:
					return c.KitRevisions(ctx, in.Kit)
				case in.Kit != "":
					return c.Kit(ctx, in.Kit, in.Revision)
				case in.Project == "":
					return c.Projects(ctx)
				case in.Document == "":
					return c.Project(ctx, in.Project)
				case in.Revisions:
					return c.Revisions(ctx, in.Project, in.Document)
				}
				d, err := c.Document(ctx, in.Project, in.Document, in.Revision)
				d.Content = pictures.Short(d.Content, in.Project, in.Document, d.Revision)
				return d, err
			})
		})
	no := false
	mcp.AddTool(s, &mcp.Tool{Name: "write", Annotations: &mcp.ToolAnnotations{DestructiveHint: &no}, Description: "Saves a scene, board, deck or document of an extension in a project, whole or as a patch, and answers with its revision and what is still wrong. Without a document, it makes the project. With kit, it saves a kit. Every version is kept."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in writeInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				if id, ok := in.Content["id"].(string); ok && in.Document == "" && in.Kit == "" {
					in.Document = id
				}
				if in.Document == "" && in.Kit == "" && (in.Content != nil || in.Patch != nil || in.Remove) {
					return nil, &api.Error{Status: 400, Code: "no-document", Message: "say which document of the project, with document"}
				}
				if in.Document == "" && in.Kit == "" {
					return c.PutProject(ctx, in.Project, api.ProjectRequest{Title: in.Title, Style: in.Style, Lang: in.Lang})
				}
				if in.Remove && in.Kit != "" {
					return map[string]string{"removed": in.Kit}, c.RemoveKit(ctx, in.Kit, in.Base)
				}
				if in.Remove {
					return map[string]string{"removed": in.Document}, c.Remove(ctx, in.Project, in.Document, in.Base)
				}
				q, err := api.SaveRequest{Base: in.Base}, error(nil)
				if in.Content != nil {
					q.Content, err = docs{ctx, c, folder}.whole(in.Content)
				}
				if in.Patch != nil && err == nil {
					q.Patch, err = docs{ctx, c, folder}.whole(in.Patch)
				}
				if err != nil {
					return nil, err
				}
				if in.Kit != "" {
					return c.SaveKit(ctx, in.Kit, q)
				}
				return c.Save(ctx, in.Project, in.Document, q)
			})
		})
	mcp.AddTool(s, &mcp.Tool{Name: "export", Annotations: &mcp.ToolAnnotations{DestructiveHint: &no}, Description: "Makes files from saved documents, or from contents, and says how that is going. When it is done, `nabu fetch <export>` or the API gets the files. They are kept for an hour."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in exportInput) (*mcp.CallToolResult, any, error) {
			return ask(ctx, connect, func(c *api.Client) (any, error) {
				if in.Export != "" {
					return c.Export(ctx, in.Export)
				}
				q := api.ExportRequest{Kind: in.Kind, Article: in.Article, Documents: in.Documents, Notes: in.Notes, Tall: in.Tall, Theme: "light", FPS: 30, Size: 1080, Steps: in.Steps, Subtitles: in.Subtitles}
				var err error
				if q.Sounds, err = hear(folder, in.Sounds); err != nil {
					return nil, err
				}
				if in.Dark {
					q.Theme = "dark"
				}
				if in.Contents == nil {
					return c.StartExport(ctx, in.Project, q)
				}
				d := docs{ctx, c, folder}
				contents, err := d.raw(in.Contents)
				kits, more := d.raw(in.Kits)
				if err := errors.Join(err, more); err != nil {
					return nil, err
				}
				return c.Make(ctx, api.FilesRequest{ExportRequest: q, Style: in.Style, Contents: contents, Kits: kits})
			})
		})
	return s
}

// ask turns an answer of the API into one of MCP. What the agent could put right is an answer, not a failure of the protocol.
func ask(ctx context.Context, connect Connect, question func(*api.Client) (any, error)) (*mcp.CallToolResult, any, error) {
	c, err := connect(ctx)
	if err != nil {
		return nil, nil, err
	}
	out, err := question(c)
	var known *api.Error
	if errors.As(err, &known) {
		b, _ := json.Marshal(known)
		return &mcp.CallToolResult{IsError: true, Content: []mcp.Content{&mcp.TextContent{Text: string(b)}}}, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	if p, ok := out.(api.RenderResponse); ok {
		if p.Mime == "image/png" {
			return &mcp.CallToolResult{Content: []mcp.Content{&mcp.ImageContent{MIMEType: p.Mime, Data: p.Data}, &mcp.TextContent{Text: p.Alt}}}, nil, nil
		}
		return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: string(p.Data)}}}, nil, nil
	}
	b, err := json.Marshal(out)
	return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: string(b)}}}, nil, err
}

// here is the folder that the server was started in, if somebody chose it. A program that starts its helpers in the root of the disk, or in the home of the user, chose nothing.
func here() string {
	at, err := os.Getwd()
	if home, _ := os.UserHomeDir(); err != nil || at == home || at == filepath.Dir(at) {
		return ""
	}
	return at
}

// Stdio serves one client over standard input and output.
func Stdio(ctx context.Context, connect Connect, version string) error {
	return New(connect, version, here()).Run(ctx, &mcp.StdioTransport{})
}

// HTTP serves any number of clients, and remembers none of them.
func HTTP(connect Connect, version string) http.Handler {
	s := New(connect, version, "")
	return mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server { return s }, &mcp.StreamableHTTPOptions{Stateless: true, JSONResponse: true})
}
