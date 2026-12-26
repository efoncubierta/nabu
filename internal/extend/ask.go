package extend

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"slices"
	"time"

	"github.com/efoncubierta/nabu/api"
)

// Project is what a service hears about a project.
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

// message is in everything that is sent to a service.
type message struct {
	Nabu    int             `json:"nabu"`
	Options json.RawMessage `json:"options"`
	Project Project         `json:"project"`
}

// Event is what happens when a hook runs.
type Event struct {
	When     string          `json:"when"`
	On       string          `json:"on"`
	Project  Project         `json:"-"`
	ID       string          `json:"id,omitempty"`
	Kind     string          `json:"kind,omitempty"` // or project, when a whole one is removed
	Revision int             `json:"revision,omitempty"`
	Content  json.RawMessage `json:"content,omitempty"`
	Export   *api.Export     `json:"export,omitempty"`
	Of       []Doc           `json:"documents,omitempty"` // of an export
}

type answer struct {
	Refuse   *string         `json:"refuse"`
	Content  json.RawMessage `json:"content"`
	Problems []api.Problem   `json:"problems"`
}

// Style is a style in a message: a script that exports kit, already dressed with the kits and the words of the project.
type Style struct {
	Name   string `json:"name"`
	Script string `json:"script"`
}

const (
	soon   = 10 * time.Second
	little = 10 << 20
	later  = 10 * time.Minute
	much   = 140 << 20 // 100 MB of files, in base64
)

// A service answers itself. One that sends Nabu somewhere else would make it knock on doors that nobody chose.
var client = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

// post asks the service of an extension. What fails here is the extension's, and says so.
func (x *Extension) post(ctx context.Context, path string, in, out any, wait time.Duration, limit int64) error {
	failed := func(why string, err error) error {
		slog.Error("an extension failed", "extension", x.ID, "request", path, "error", err)
		return &api.Error{Status: 502, Code: "extension-failed", Message: fmt.Sprintf("the extension %s %s", x.ID, why)}
	}
	b, err := json.Marshal(in)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, "POST", x.Service+path, bytes.NewReader(b))
	if err != nil {
		return err
	}
	r.Header.Set("Content-Type", "application/json")
	if x.secret != "" {
		r.Header.Set("Authorization", "Bearer "+x.secret)
	}
	res, err := client.Do(r)
	if err != nil {
		var where *url.Error // it has the address, which is for the log
		if errors.As(err, &where) && where.Timeout() {
			return failed(fmt.Sprintf("took more than %s", wait), err)
		}
		return failed("doesn't answer", err)
	}
	defer res.Body.Close()
	b, err = io.ReadAll(io.LimitReader(res.Body, limit+1))
	switch {
	case err != nil:
		return failed("stopped in the middle of its answer", err)
	case int64(len(b)) > limit:
		return failed(fmt.Sprintf("answered more than %d MB", limit>>20), nil)
	case res.StatusCode != 200:
		return failed("answered "+res.Status, errors.New(string(b[:min(len(b), 500)])))
	}
	if err := strict(b, out); err != nil {
		return failed("answered something that can't be understood: "+err.Error(), err)
	}
	return nil
}

func (x *Extension) message(p Project) message { return message{Format, x.options, p} }

// mine puts the name of the extension in front of its problems, so that nobody takes them for Nabu's.
func (x *Extension) mine(all []api.Problem) []api.Problem {
	for i := range all {
		all[i].Code = x.ID + "/" + all[i].Code
	}
	return all
}

// about says if a hook is about an event.
func (h Hook) about(e Event) bool {
	if h.When != e.When || h.On != e.On {
		return false
	}
	return len(h.Kinds) == 0 || e.Kind == "project" || slices.Contains(h.Kinds, e.Kind) || slices.ContainsFunc(e.Of, func(d Doc) bool { return slices.Contains(h.Kinds, d.Kind) })
}

// Run asks every extension that takes part in an event, in order. It gives the content as they leave it, and their problems.
func (s *Set) Run(ctx context.Context, e Event) (json.RawMessage, []api.Problem, error) {
	var problems []api.Problem
	for _, x := range s.Extensions {
		if !slices.ContainsFunc(x.Hooks, func(h Hook) bool { return h.about(e) }) {
			continue
		}
		var a answer
		if err := x.post(ctx, "/hook", struct {
			message
			Event
		}{x.message(e.Project), e}, &a, soon, little); err != nil {
			return nil, nil, err
		}
		wrong := func(what string) error {
			return &api.Error{Status: 502, Code: "extension-failed", Message: fmt.Sprintf("the extension %s %s %s %s, which is not possible", x.ID, what, e.When, e.On)}
		}
		switch {
		case a.Refuse != nil && e.When == "after":
			return nil, nil, wrong("refused")
		case a.Refuse != nil:
			return nil, nil, &api.Error{Status: 422, Code: "refused", Message: x.ID + ": " + *a.Refuse}
		case a.Content != nil && (e.When != "before" || e.On != "save"):
			return nil, nil, wrong("changed the content")
		case len(a.Problems) > 0 && (e.When != "after" || e.On != "check"):
			return nil, nil, wrong("found problems")
		}
		if a.Content != nil {
			e.Content = a.Content
		}
		problems = append(problems, x.mine(a.Problems)...)
	}
	return e.Content, problems, nil
}

// Wants says if any extension takes part in an event.
func (s *Set) Wants(e Event) bool {
	return slices.ContainsFunc(s.Extensions, func(x *Extension) bool {
		return slices.ContainsFunc(x.Hooks, func(h Hook) bool { return h.about(e) })
	})
}

// Tell lets the extensions know what happened. Nobody waits for them, and what goes wrong is only written down.
func (s *Set) Tell(ctx context.Context, e Event) {
	for _, x := range s.Extensions {
		if slices.ContainsFunc(x.Hooks, func(h Hook) bool { return h.about(e) }) {
			var a json.RawMessage
			x.post(ctx, "/hook", struct {
				message
				Event
			}{x.message(e.Project), e}, &a, soon, little)
		}
	}
}

// Check asks what is wrong with a document of an extension. The code "shape" is for one that can't be kept.
func (k Kind) Check(ctx context.Context, p Project, id string, content json.RawMessage, documents map[string]Doc, style *Style) ([]api.Problem, error) {
	var a struct {
		Problems []api.Problem `json:"problems"`
	}
	err := k.By.post(ctx, "/check", struct {
		message
		ID        string          `json:"id"`
		Kind      string          `json:"kind"`
		Content   json.RawMessage `json:"content"`
		Documents map[string]Doc  `json:"documents"`
		Style     *Style          `json:"style,omitempty"`
	}{k.By.message(p), id, k.ID, content, documents, style}, &a, soon, little)
	for i, x := range a.Problems {
		if x.Code != "shape" {
			a.Problems[i].Code = k.By.ID + "/" + x.Code
		}
	}
	return a.Problems, err
}

// Make asks for the files of an export. The documents are the ones asked for, and then the ones they use.
func (e Export) Make(ctx context.Context, p Project, q api.ExportRequest, documents []Doc, material []File) ([]File, error) {
	var a struct {
		Files []File `json:"files"`
		Error string `json:"error"` // for whoever asked: why it can't be made
	}
	err := e.By.post(ctx, "/export", struct {
		message
		Export    string            `json:"export"`
		Request   api.ExportRequest `json:"request"`
		Documents []Doc             `json:"documents"`
		Material  []File            `json:"material,omitempty"`
	}{e.By.message(p), e.ID, q, documents, material}, &a, later, much)
	if err == nil && a.Error != "" {
		err = &api.Error{Code: "refused", Message: e.By.ID + ": " + a.Error}
	}
	if err == nil && len(a.Files) == 0 {
		err = &api.Error{Code: "extension-failed", Message: "the extension " + e.By.ID + " made no files"}
	}
	return a.Files, err
}
