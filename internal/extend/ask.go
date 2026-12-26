package extend

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"slices"
	"time"

	"github.com/efoncubierta/nabu/api"
)

// Project is what an extension hears about a project.
type Project struct {
	ID    string `json:"id,omitempty"`
	Title string `json:"title,omitempty"`
	Style string `json:"style"`
	Lang  string `json:"lang"`
}

// Doc is a document in a message.
type Doc struct {
	ID       string          `json:"id"`
	Kind     string          `json:"kind"`
	Revision int             `json:"revision,omitempty"`
	Content  json.RawMessage `json:"content"`
}

// File is a file in a message. In JSON, data is base64.
type File struct {
	Path string `json:"path"`
	Data []byte `json:"data"`
}

// message is in everything that an extension gets.
type message struct {
	Options json.RawMessage `json:"options"`
	Project Project         `json:"project"`
}

// Style is a style in a message. The page makes it into kit, ready to draw: a script that exports kit, already dressed with the kits and the words of the project.
type Style struct {
	Name   string `json:"name"`
	Script string `json:"script"`
}

const (
	later = 10 * time.Minute
	most  = 100 << 20 // of files, in bytes
)

// Runner asks a function of the code of an extension, in a closed page. Alone is in a page of its own.
type Runner func(ctx context.Context, x *Extension, alone bool, wait time.Duration, what string, out any, args ...any) error

// Has are the functions that the code of an extension needs.
func (x *Extension) Has() (out []string) {
	if len(x.Checks)+len(x.Kinds) > 0 {
		out = append(out, "check")
	}
	if len(x.Exports) > 0 {
		out = append(out, "make")
	}
	return out
}

// Folder has the files of an extension.
func (x *Extension) Folder() fs.FS { return x.files }

// failed says that what went wrong is the extension's.
func (x *Extension) failed(err error) error {
	var ours *api.Error
	if err == nil || errors.As(err, &ours) || errors.Is(err, context.Canceled) {
		return err
	}
	slog.Error("an extension failed", "extension", x.ID, "error", err)
	return &api.Error{Status: 502, Code: "extension-failed", Message: "the extension " + x.ID + ": " + err.Error()}
}

func (x *Extension) message(p Project) message { return message{x.options, p} }

// check asks for the problems of a document. They have the name of the extension in front, so that nobody takes them for Nabu's.
func (x *Extension) check(ctx context.Context, s *Set, p Project, d Doc, documents map[string]Doc, style *Style) (all []api.Problem, err error) {
	err = s.Run(ctx, x, false, s.Wait, "check", &all, struct {
		message
		Doc
		Documents map[string]Doc `json:"documents"`
		Style     *Style         `json:"style,omitempty"`
	}{x.message(p), d, documents, style})
	return all, x.failed(err)
}

// Rules asks every extension that has rules for a kind, in order.
func (s *Set) Rules(ctx context.Context, p Project, d Doc, documents map[string]Doc) (problems []api.Problem, err error) {
	for _, x := range s.Extensions {
		if !slices.Contains(x.Checks, d.Kind) {
			continue
		}
		all, err := x.check(ctx, s, p, d, documents, nil)
		if err != nil {
			return nil, err
		}
		for i := range all {
			all[i].Code = x.ID + "/" + all[i].Code
		}
		problems = append(problems, all...)
	}
	return problems, nil
}

// Check asks what is wrong with a document of an extension. The code "shape" is for one that can't be kept.
func (s *Set) Check(ctx context.Context, k Kind, p Project, d Doc, documents map[string]Doc, style *Style) ([]api.Problem, error) {
	all, err := k.By.check(ctx, s, p, d, documents, style)
	for i, x := range all {
		if x.Code != "shape" {
			all[i].Code = k.By.ID + "/" + x.Code
		}
	}
	return all, err
}

// Make asks for the files of an export. The documents are the ones asked for, and then the ones they use.
func (s *Set) Make(ctx context.Context, e Export, p Project, q api.ExportRequest, documents []Doc, material []File, style *Style) (files []File, err error) {
	err = s.Run(ctx, e.By, true, later, "make", &files, struct {
		message
		Export    string            `json:"export"`
		Request   api.ExportRequest `json:"request"`
		Documents []Doc             `json:"documents"`
		Material  []File            `json:"material,omitempty"`
		Style     *Style            `json:"style,omitempty"`
	}{e.By.message(p), e.ID, q, documents, material, style}, most)
	return files, e.By.failed(err)
}
