package engine

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io/fs"

	nabuapi "github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/evanw/esbuild/pkg/api"
)

// Format is the version of the documents that this Nabu writes. packages/engine/src/version.ts decides it.
func (e *Engine) Format() (n int, err error) {
	b, err := fs.ReadFile(e.source, "packages/engine/schema/format.json")
	if err != nil {
		return 0, err
	}
	return n, json.Unmarshal(b, &n)
}

// Current gives a document or a kit in the newest format, with its number, and the format it was in if that was an older
// one. Only an older one needs the browser, because the changes between formats are written once, for it and for the
// library. What is no document, or belongs to an extension, comes back as it is.
func (e *Engine) Current(ctx context.Context, content json.RawMessage) (_ json.RawMessage, from int, err error) {
	var said struct{ Nabu, Kind json.RawMessage }
	if json.Unmarshal(content, &said) != nil || said.Kind != nil || !bytes.HasPrefix(bytes.TrimSpace(content), []byte("{")) {
		return content, 0, nil
	}
	now, err := e.Format()
	if err != nil {
		return nil, 0, err
	}
	is := 1
	if said.Nabu != nil && (json.Unmarshal(said.Nabu, &is) != nil || is < 1) {
		return content, 0, nil // the check says what is wrong with it
	}
	switch {
	case is > now:
		return nil, 0, &nabuapi.Error{Status: 422, Code: "newer-format", Message: fmt.Sprintf("it is written in format %d, and this Nabu reads up to %d. It needs a newer Nabu", is, now)}
	case is == now && said.Nabu != nil:
		return content, 0, nil
	case is == now:
		return numbered(content, now), 0, nil
	}
	js, err := Call("current", content)
	if err != nil {
		return nil, 0, err
	}
	ctx, cancel := context.WithTimeoutCause(ctx, e.limit, &nabuapi.Error{Status: 422, Code: "too-slow", Message: "it took too long to bring it to the newest format"})
	defer cancel()
	var out json.RawMessage
	err = e.in(ctx, "versions", "", e.versions, func(tab *chrome.Tab) error { return tab.Eval(ctx, js, &out) })
	return out, is, err
}

// numbered puts the number first, and leaves the rest as somebody wrote it.
func numbered(content json.RawMessage, n int) json.RawMessage {
	rest := bytes.TrimLeft(bytes.TrimLeft(content, " \t\r\n")[1:], " \t\r\n")
	comma := ","
	if rest[0] == '}' {
		comma = ""
	}
	return append(fmt.Appendf(nil, `{"nabu":%d%s`, n, comma), rest...)
}

// versions opens a page that knows the changes between formats, and no style.
func (e *Engine) versions(ctx context.Context) (*chrome.Tab, error) {
	script, err := e.build(nil, "pack", `import { current } from 'nabu:packages/engine/src/version.ts'; window.nabu = { current: d => current(d) };`, api.FormatIIFE, false)
	if err != nil {
		return nil, err
	}
	c, err := e.browser()
	if err != nil {
		return nil, err
	}
	tab, err := c.Blank(ctx, blank("default-src 'none'"), chrome.Size{Width: 100, Height: 100, Scale: 1})
	if err != nil {
		return nil, err
	}
	if err := tab.Until(ctx, loaded); err != nil {
		return nil, err
	}
	return tab, tab.Eval(ctx, script+"\ntrue", nil)
}
