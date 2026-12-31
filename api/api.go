// Package api is the contract between Nabu's server and everything that asks it for something.
// It has the client too, and it must stay light: the command line is built from it.
package api

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Spec describes the API in OpenAPI.
//
//go:embed openapi.json
var Spec []byte

// Style is one of the looks there are: a style, or a kit.
type Style struct {
	Name    string `json:"name"`
	Title   string `json:"title"`
	About   string `json:"about,omitempty"` // how it looks, and what it is good for
	BuiltIn bool   `json:"built_in"`
	Base    string `json:"base,omitempty"` // of a kit: the style that draws it
}

// FigureSet is some figures that belong together, such as those for maths. A look asks for one after its style: clean,maths.
type FigureSet struct {
	Name    string            `json:"name"`
	Title   string            `json:"title"`
	About   string            `json:"about"`
	Figures map[string]string `json:"figures"` // each one, and what it is for
	BuiltIn bool              `json:"built_in"`
}

// Kit is a style with parts and colours of your own, as data. Every version is kept.
type Kit struct {
	ID       string          `json:"id"`
	Title    string          `json:"title"`
	About    string          `json:"about"`
	Base     string          `json:"base"`
	Starter  bool            `json:"starter,omitempty"` // it comes with Nabu or was installed, and nobody has changed it here
	Problems int             `json:"problems"`
	Revision int             `json:"revision"` // 0 for a starter
	Updated  string          `json:"updated,omitempty"`
	Content  json.RawMessage `json:"content,omitempty"`
}

// Problem is something wrong with a scene.
type Problem struct {
	Code    string `json:"code"`
	Path    string `json:"path"`
	Message string `json:"message"`
	Where   *struct {
		Layout string `json:"layout"`
		Steps  []int  `json:"steps"`
		With   string `json:"with,omitempty"`
	} `json:"where,omitempty"`
	Fixed bool `json:"fixed,omitempty"` // the fix in the answer clears it
}

// Change is one operation of a JSON Patch.
type Change struct {
	Op    string          `json:"op"`
	Path  string          `json:"path"`
	Value json.RawMessage `json:"value"`
}

// Which says what a request is about: content that is sent, with a style, or a document that is saved in a project.
// Content with a project uses its style and, in a deck, its scenes. A complete request brings all that itself, so that
// nothing has to be saved: the kits that its style names, and the documents that it uses.
type Which struct {
	Style    string            `json:"style,omitempty"`
	Lang     string            `json:"lang,omitempty"`  // of the names of parts; a project has its own
	Scene    json.RawMessage   `json:"scene,omitempty"` // a scene, a board, a deck or a kit, or a document of an extension
	Kits     []json.RawMessage `json:"kits,omitempty"`  // kits that the style names, whole. They go before saved ones
	Uses     []json.RawMessage `json:"uses,omitempty"`  // documents that this one uses, such as the scenes of a deck
	Kit      string            `json:"kit,omitempty"`   // or a kit by its name, saved or one that comes with Nabu
	Project  string            `json:"project,omitempty"`
	Document string            `json:"document,omitempty"`
	Revision int               `json:"revision,omitempty"` // 0 is the last one
}

// CheckRequest asks what is wrong with a scene.
type CheckRequest struct {
	Which
	Fix bool `json:"fix,omitempty"` // send back the scene with the fix in it
}

// CheckResponse has every problem found. None means the scene is clean.
type CheckResponse struct {
	OK       bool            `json:"ok"`
	Problems []Problem       `json:"problems"`
	Fix      []Change        `json:"fix,omitempty"`      // a JSON Patch that was tried: it clears what is marked as fixed, and brings nothing new
	Left     int             `json:"left"`               // how many problems stay after the fix
	Placed   []string        `json:"placed,omitempty"`   // the parts that had no place and got one
	Scene    json.RawMessage `json:"scene,omitempty"`    // with the fix in it, if that was asked for, or in the newest format, if it was in an older one
	Upgraded int             `json:"upgraded,omitempty"` // the format it was in, if that is an older one
}

// RenderRequest asks for a picture of a scene, or for what is in it, in words.
type RenderRequest struct {
	Which
	Format  string  `json:"format,omitempty"` // png, svg or outline
	Step    int     `json:"step,omitempty"`   // from 1; 0 is the last. In a deck, every stop of every slide is one
	All     bool    `json:"all,omitempty"`    // every step on one sheet
	Tall    bool    `json:"tall,omitempty"`
	Caption bool    `json:"caption,omitempty"`
	Theme   string  `json:"theme,omitempty"`
	Grey    bool    `json:"grey,omitempty"` // a PNG without colour, to see what is only told by it
	Scale   float64 `json:"scale,omitempty"`
}

// RenderResponse is the picture. Data is base64 in the JSON.
type RenderResponse struct {
	Mime    string          `json:"mime,omitempty"`
	Width   int             `json:"width,omitempty"`
	Height  int             `json:"height,omitempty"`
	Alt     string          `json:"alt,omitempty"`
	Data    []byte          `json:"data,omitempty"`
	Outline json.RawMessage `json:"outline,omitempty"`
}

// Project is a set of scenes, boards and decks with one style.
type Project struct {
	ID        string          `json:"id"`
	Title     string          `json:"title"`
	Style     string          `json:"style"`
	Lang      string          `json:"lang"`
	Words     json.RawMessage `json:"words,omitempty"` // the player's own words, in another language
	Updated   string          `json:"updated"`
	Documents []Document      `json:"documents,omitempty"`
	Breaks    []Broken        `json:"breaks,omitempty"` // after a change of style: what has to be put right in it
}

// ProjectRequest makes a project or changes it. What is left out stays as it is.
type ProjectRequest struct {
	Title string          `json:"title,omitempty"`
	Style string          `json:"style,omitempty"`
	Lang  string          `json:"lang,omitempty"`
	Words json.RawMessage `json:"words,omitempty"`
}

// Document is a scene, a board or a deck in a project.
type Document struct {
	ID       string          `json:"id"`
	Kind     string          `json:"kind"`
	About    string          `json:"about"`
	Problems int             `json:"problems"` // how many it had when it was saved
	Revision int             `json:"revision"`
	Updated  string          `json:"updated"`
	Content  json.RawMessage `json:"content,omitempty"`
}

// Revision is one version of a document.
type Revision struct {
	Revision int    `json:"revision"`
	Updated  string `json:"updated"`
	Removed  bool   `json:"removed,omitempty"`
}

// SaveRequest is a whole document, or changes to the one there is. Base is the revision they were made from; a new document has none.
type SaveRequest struct {
	Content json.RawMessage `json:"content,omitempty"`
	Patch   json.RawMessage `json:"patch,omitempty"` // a JSON Patch
	Base    int             `json:"base,omitempty"`
}

// SaveResponse says what was saved, and what is still wrong with it.
type SaveResponse struct {
	ID       string `json:"id"`
	Kind     string `json:"kind"`
	Revision int    `json:"revision"`
	CheckResponse
	Breaks []Broken `json:"breaks,omitempty"` // decks that show this scene, and don't fit it any more
	Behind []string `json:"behind,omitempty"` // for a kit: projects that stay on an earlier revision until they are told to change
}

// Broken is a document with something to put right because of a change somewhere else.
type Broken struct {
	ID       string    `json:"id"`
	Problems []Problem `json:"problems"`
}

// ExportRequest asks for files.
type ExportRequest struct {
	Kind      string   `json:"kind"`                // material, slides, video, card, article or all, or one that an extension brings
	Article   string   `json:"article,omitempty"`   // for article and all: a text in Markdown that names the drawings it shows, and a talk
	Documents []string `json:"documents,omitempty"` // a material can leave them out, for all; an article says which; the others need one
	Notes     bool     `json:"notes,omitempty"`     // keep the speaker's notes
	Anyway    bool     `json:"anyway,omitempty"`    // also with problems
	Theme     string   `json:"theme,omitempty"`     // of a card and a video; the rest is for video
	Tall      bool     `json:"tall,omitempty"`
	From      float64  `json:"from,omitempty"` // seconds
	To        float64  `json:"to,omitempty"`   // 0 is the end
	FPS       int      `json:"fps,omitempty"`
	Size      int      `json:"size,omitempty"`  // pixels on the short side
	Steps     []int    `json:"steps,omitempty"` // the first and the last to show, counting from 1, in place of from and to; of a deck, its stops
	Sounds    []Sound  `json:"sounds,omitempty"`
	Subtitles string   `json:"subtitles,omitempty"` // of a deck, made of its notes: file, beside the video, or picture, written below the slide as well
}

// Sound is what is heard in one step of a video, or at one stop of a deck. The step lasts what it takes to hear it.
type Sound struct {
	Step int    `json:"step"` // counting from 1
	Data []byte `json:"data"` // the whole file, MP3, WAV or Ogg; in JSON as base64
}

// FilesRequest asks for files of documents that are not saved. Documents names those to make, of the ones in Contents.
type FilesRequest struct {
	ExportRequest
	Style    string            `json:"style"`
	Lang     string            `json:"lang,omitempty"`
	Name     string            `json:"name,omitempty"` // of a material
	Title    string            `json:"title,omitempty"`
	Words    json.RawMessage   `json:"words,omitempty"` // the player's own words, in another language
	Contents []json.RawMessage `json:"contents"`
	Kits     []json.RawMessage `json:"kits,omitempty"` // that the style names
}

// StyleRequest asks what there is to draw with, also with kits that are not saved.
type StyleRequest struct {
	Style string            `json:"style"`
	Lang  string            `json:"lang,omitempty"`
	For   string            `json:"for,omitempty"` // adds how to write one: scene, board, deck, kit or a kind that an extension brings
	Kits  []json.RawMessage `json:"kits,omitempty"`
}

// Workspace is a closed room: what is saved in one can't be seen from another. Whoever runs a program on top of Nabu
// chooses the names. A workspace is there when something is saved in it.
type Workspace struct {
	ID       string `json:"id"`
	Projects int    `json:"projects"`
	Kits     int    `json:"kits"`
}

// Export is a set of files, and how it is going.
type Export struct {
	ID      string `json:"id"`
	Project string `json:"project,omitempty"` // none if it was made from what was sent
	Kind    string `json:"kind"`
	Status  string `json:"status"` // waiting, working, done or failed
	Done    int    `json:"done"`   // of All: pictures or frames
	All     int    `json:"all"`
	Files   []File `json:"files,omitempty"`
	Silent  []int  `json:"silent,omitempty"` // steps of a video without a sound, when others have one
	Error   *Error `json:"error,omitempty"`
	Until   string `json:"until,omitempty"` // when the files go
}

// File is one file of an export.
type File struct {
	Path string `json:"path"`
	Size int64  `json:"size"`
}

// Extension is something that whoever runs the server added to it.
type Extension struct {
	ID       string    `json:"id"`
	Title    string    `json:"title"`
	About    string    `json:"about,omitempty"`
	Version  string    `json:"version"`
	By       string    `json:"by,omitempty"`
	Licence  string    `json:"licence,omitempty"`
	Home     string    `json:"home,omitempty"`
	Styles   []string  `json:"styles,omitempty"`
	Kits     []string  `json:"kits,omitempty"`
	Figures  []string  `json:"figures,omitempty"`  // sets of them
	Kinds    []Brought `json:"kinds,omitempty"`    // of document: check, save and export them like Nabu's own
	Exports  []Brought `json:"exports,omitempty"`  // kinds of files
	Checks   []string  `json:"checks,omitempty"`   // the kinds it has rules for, besides its own
	Replaces []string  `json:"replaces,omitempty"` // of Nabu's own
}

// Brought is a kind of document or of files that an extension brings.
type Brought struct {
	ID    string   `json:"id"`
	Title string   `json:"title"`
	About string   `json:"about,omitempty"`
	Of    []string `json:"of,omitempty"` // for files: the kinds they are made from
}

// Health says who is answering.
type Health struct {
	Name       string   `json:"name"`
	Version    string   `json:"version"`
	Folder     string   `json:"folder"`            // that it works on
	Workspaces bool     `json:"workspaces"`        // whether it keeps anything
	Catalogue  bool     `json:"catalogue"`         // whether there is a page to look at what it has, at /catalogue/
	Missing    []string `json:"missing,omitempty"` // what it needs and isn't installed, each with how to get it
}

// Error is what the server answers when it can't do something.
type Error struct {
	Status   int       `json:"-"`
	Code     string    `json:"code"`
	Message  string    `json:"message"`
	Problems []Problem `json:"problems,omitempty"`
	Revision int       `json:"revision,omitempty"` // where the document is, if that was the trouble
}

func (e *Error) Error() string { return e.Message }

// Client talks to a server. For a workspace, Base is the address of the server and /workspaces/<id>.
type Client struct {
	Base  string
	Token string
	HTTP  *http.Client
}

func (c *Client) do(ctx context.Context, method, path string, in, out any) error {
	var body io.Reader
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(b)
	}
	r, err := http.NewRequestWithContext(ctx, method, strings.TrimSuffix(c.Base, "/")+path, body)
	if err != nil {
		return err
	}
	r.Header.Set("Content-Type", "application/json")
	if c.Token != "" {
		r.Header.Set("Authorization", "Bearer "+c.Token)
	}
	h := c.HTTP
	if h == nil {
		h = http.DefaultClient
	}
	res, err := h.Do(r)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(res.Body)
	if err != nil {
		return err
	}
	if res.StatusCode >= 400 {
		var e struct{ Error *Error }
		if json.Unmarshal(b, &e) == nil && e.Error != nil {
			e.Error.Status = res.StatusCode
			return e.Error
		}
		return fmt.Errorf("%s answered %s", c.Base, res.Status)
	}
	if out == nil {
		return nil
	}
	if raw, ok := out.(*json.RawMessage); ok {
		*raw = b
		return nil
	}
	return json.Unmarshal(b, out)
}

func (c *Client) Health(ctx context.Context) (h Health, err error) {
	return h, c.do(ctx, "GET", "/v1/health", nil, &h)
}

// Extensions lists what was added to this server.
func (c *Client) Extensions(ctx context.Context) (x []Extension, err error) {
	return x, c.do(ctx, "GET", "/v1/extensions", nil, &x)
}

func (c *Client) Styles(ctx context.Context) (s []Style, err error) {
	return s, c.do(ctx, "GET", "/v1/styles", nil, &s)
}

// Figures lists the sets of figures there are.
func (c *Client) Figures(ctx context.Context) (s []FigureSet, err error) {
	return s, c.do(ctx, "GET", "/v1/figures", nil, &s)
}

// Style describes one style. If kind is scene, board, deck or kit, how to write one comes with it. The names are in lang.
func (c *Client) Style(ctx context.Context, name, kind, lang string) (s json.RawMessage, err error) {
	q := url.Values{}
	for k, v := range map[string]string{"for": kind, "lang": lang} {
		if v != "" {
			q.Set(k, v)
		}
	}
	return s, c.do(ctx, "GET", "/v1/styles/"+url.PathEscape(name)+"?"+q.Encode(), nil, &s)
}

// Describe is Style with kits that are not saved.
func (c *Client) Describe(ctx context.Context, r StyleRequest) (s json.RawMessage, err error) {
	return s, c.do(ctx, "POST", "/v1/describe", r, &s)
}

// Schema is the format of a scene or board, in one style.
func (c *Client) Schema(ctx context.Context, style, kind string) (s json.RawMessage, err error) {
	return s, c.do(ctx, "GET", "/v1/styles/"+url.PathEscape(style)+"/schemas/"+url.PathEscape(kind), nil, &s)
}

func (c *Client) Check(ctx context.Context, r CheckRequest) (a CheckResponse, err error) {
	return a, c.do(ctx, "POST", "/v1/check", r, &a)
}

func (c *Client) Render(ctx context.Context, r RenderRequest) (a RenderResponse, err error) {
	return a, c.do(ctx, "POST", "/v1/render", r, &a)
}

// Kits lists the kits there are: the ones that were saved, and the starters nobody has changed.
func (c *Client) Kits(ctx context.Context) (k []Kit, err error) {
	return k, c.do(ctx, "GET", "/v1/kits", nil, &k)
}

// Kit gives a kit with its content. Revision 0 is the last one.
func (c *Client) Kit(ctx context.Context, id string, revision int) (k Kit, err error) {
	return k, c.do(ctx, "GET", fmt.Sprintf("/v1/kits/%s?revision=%d", url.PathEscape(id), revision), nil, &k)
}

func (c *Client) KitRevisions(ctx context.Context, id string) (r []Revision, err error) {
	return r, c.do(ctx, "GET", "/v1/kits/"+url.PathEscape(id)+"?revisions=true", nil, &r)
}

func (c *Client) SaveKit(ctx context.Context, id string, r SaveRequest) (a SaveResponse, err error) {
	return a, c.do(ctx, "PUT", "/v1/kits/"+url.PathEscape(id), r, &a)
}

// RemoveKit takes a kit away. Its revisions stay. A starter comes back as it was.
func (c *Client) RemoveKit(ctx context.Context, id string, base int) error {
	return c.do(ctx, "DELETE", fmt.Sprintf("/v1/kits/%s?base=%d", url.PathEscape(id), base), nil, nil)
}

func (c *Client) Projects(ctx context.Context) (p []Project, err error) {
	return p, c.do(ctx, "GET", "/v1/projects", nil, &p)
}

func at(project string, document ...string) string {
	path := "/v1/projects/" + url.PathEscape(project)
	if len(document) > 0 { // the slashes in it are part of the path
		path += "/documents/" + (&url.URL{Path: document[0]}).EscapedPath()
	}
	return path
}

// Project gives a project, and the list of what is in it.
func (c *Client) Project(ctx context.Context, id string) (p Project, err error) {
	return p, c.do(ctx, "GET", at(id), nil, &p)
}

func (c *Client) PutProject(ctx context.Context, id string, r ProjectRequest) (p Project, err error) {
	return p, c.do(ctx, "PUT", at(id), r, &p)
}

// RemoveProject removes a project with all its history.
func (c *Client) RemoveProject(ctx context.Context, id string) error {
	return c.do(ctx, "DELETE", at(id), nil, nil)
}

// Document gives a document with its content. Revision 0 is the last one.
func (c *Client) Document(ctx context.Context, project, id string, revision int) (d Document, err error) {
	return d, c.do(ctx, "GET", fmt.Sprintf("%s?revision=%d", at(project, id), revision), nil, &d)
}

func (c *Client) Revisions(ctx context.Context, project, id string) (r []Revision, err error) {
	return r, c.do(ctx, "GET", at(project, id)+"?revisions=true", nil, &r)
}

func (c *Client) Save(ctx context.Context, project, id string, r SaveRequest) (a SaveResponse, err error) {
	return a, c.do(ctx, "PUT", at(project, id), r, &a)
}

// Remove takes a document away. Its revisions stay, so it can be saved again.
func (c *Client) Remove(ctx context.Context, project, id string, base int) error {
	return c.do(ctx, "DELETE", fmt.Sprintf("%s?base=%d", at(project, id), base), nil, nil)
}

func (c *Client) StartExport(ctx context.Context, project string, r ExportRequest) (e Export, err error) {
	return e, c.do(ctx, "POST", at(project)+"/exports", r, &e)
}

// Make starts an export of documents that are not saved.
func (c *Client) Make(ctx context.Context, r FilesRequest) (e Export, err error) {
	return e, c.do(ctx, "POST", "/v1/exports", r, &e)
}

// RemoveExport takes the files away before their time.
func (c *Client) RemoveExport(ctx context.Context, id string) error {
	return c.do(ctx, "DELETE", "/v1/exports/"+url.PathEscape(id), nil, nil)
}

// Workspaces lists the ones with something in them. Only from outside of any.
func (c *Client) Workspaces(ctx context.Context) (w []Workspace, err error) {
	return w, c.do(ctx, "GET", "/v1/workspaces", nil, &w)
}

// RemoveWorkspace removes a workspace with everything in it. There is no way back.
func (c *Client) RemoveWorkspace(ctx context.Context, id string) error {
	return c.do(ctx, "DELETE", "/v1/workspaces/"+url.PathEscape(id), nil, nil)
}

func (c *Client) Export(ctx context.Context, id string) (e Export, err error) {
	return e, c.do(ctx, "GET", "/v1/exports/"+url.PathEscape(id), nil, &e)
}

// File gives one file of an export.
func (c *Client) File(ctx context.Context, export, path string) (b []byte, err error) {
	return b, c.do(ctx, "GET", "/v1/exports/"+url.PathEscape(export)+"/files/"+(&url.URL{Path: path}).EscapedPath(), nil, (*json.RawMessage)(&b))
}

// CatalogueKey opens the catalogue of a server until a time, and nothing else. It comes from the token and doesn't tell it, because
// the token is never for a browser. It ends because an address is kept in histories and logs.
func CatalogueKey(token string, until time.Time) string {
	end := strconv.FormatInt(until.Unix(), 10)
	h := hmac.New(sha256.New, []byte(token))
	h.Write([]byte("nabu catalogue " + end))
	return end + "." + hex.EncodeToString(h.Sum(nil))
}
