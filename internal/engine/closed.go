package engine

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/efoncubierta/nabu/internal/chrome"
	"github.com/evanw/esbuild/pkg/api"
)

// Code is the code of an extension: extension.js in its folder, and what it has to have in it.
type Code struct {
	fs.FS
	Has []string // check, make
}

// Build joins the code of an extension into one script. It can import its own files, and from Nabu what any other program can:
// the engine of this server, so that the two never differ.
func (e *Engine) Build(c Code) (string, error) {
	return e.build(map[string]fs.FS{"extension": c.FS}, `import { `+strings.Join(c.Has, ", ")+` } from 'extension:extension.js'; import { inside } from 'nabu:apps/host/src/extension.ts';
window.nabu = inside({ `+strings.Join(c.Has, ", ")+` });`, api.FormatIIFE, false)
}

// Closed asks the code of an extension, in a page that reaches nothing: see chrome.Closed. Questions with the same key go to the
// same page, one after another. Without a key it gets a new one, for work that takes long, and it goes when that is done.
func (e *Engine) Closed(ctx context.Context, key string, c Code, limit time.Duration, what string, out any, args ...any) error {
	ctx, cancel := context.WithTimeoutCause(ctx, limit, fmt.Errorf("took more than %s", limit))
	defer cancel()
	open := func(ctx context.Context) (*chrome.Tab, error) {
		script, err := e.Build(c)
		if err != nil {
			return nil, err
		}
		b, err := e.browser()
		if err != nil {
			return nil, err
		}
		// A style is a script that arrives as data. Nothing else can be loaded.
		tab, err := b.Closed(ctx, blank("default-src 'none'; script-src data:; style-src 'unsafe-inline'; img-src data:; font-src data:"))
		if err != nil {
			return nil, err
		}
		if err := errors.Join(tab.Until(ctx, loaded), tab.Eval(ctx, script+"\ntrue", nil)); err != nil {
			tab.Stop()
			return nil, err
		}
		return tab, nil
	}
	if key == "" {
		tab, err := open(ctx)
		if err != nil {
			return err
		}
		defer tab.Stop()
		if err = say(ctx, tab, out, what, args); err != nil && ctx.Err() != nil {
			err = context.Cause(ctx)
		}
		return err
	}
	return e.in(ctx, "extension "+key, e.stamp(c.FS), open, func(tab *chrome.Tab) error { return say(ctx, tab, out, what, args) })
}

const piece = 8 << 20

// say calls a function of the page. What is large goes in pieces, because Chrome takes little at once.
func say(ctx context.Context, tab *chrome.Tab, out any, what string, args []any) error {
	b, err := json.Marshal(args)
	if err != nil {
		return err
	}
	if len(b) <= piece {
		js, err := Call(what, args...)
		if err != nil {
			return err
		}
		return tab.Eval(ctx, js, out)
	}
	if err := tab.Eval(ctx, "globalThis.pieces = []; true", nil); err != nil {
		return err
	}
	for len(b) > 0 {
		n := min(piece, len(b))
		for n < len(b) && !utf8.RuneStart(b[n]) { // not in the middle of a letter
			n--
		}
		quoted, _ := json.Marshal(string(b[:n]))
		if err := tab.Eval(ctx, "pieces.push("+string(quoted)+")", nil); err != nil {
			return err
		}
		b = b[n:]
	}
	return tab.Eval(ctx, "nabu."+what+"(...JSON.parse(pieces.splice(0).join('')))", out)
}
