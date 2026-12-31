// Package article reads a text in Markdown that shows drawings, and writes it as a part of a web page.
//
// It knows what a text to read needs, and nothing more: headings, paragraphs, lists, quotes, bold, italics, code, links and
// notes. There is no HTML in it: what looks like a tag is written as it is. A line with only ![caption](file) is a drawing.
package article

import (
	"errors"
	"fmt"
	"html"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Article is a text, with what it says about itself between two lines of three dashes at the top.
type Article struct {
	Title   string
	Summary string // a sentence or two, below the title and where it is shared
	Lang    string // such as en
	Talk    string // the file or the id of the deck that tells the same
	Address string // where the page will be, so that others can show its picture when it is shared

	body []block
	ids  []string          // of its notes, in the order they are used
	said map[string]string // the words of each note
}

type block struct {
	kind  string // p, h2, h3, ul, ol, quote, code or draw
	lines []string
	ref   Ref
}

// Ref is a drawing in the text.
type Ref struct {
	File string // as somebody wrote it: a file beside the text, or an id
	Step int    // where it begins, or 0
}

var (
	heading  = regexp.MustCompile(`^(#{1,3}) +(.+?) *#*$`)
	drawing  = regexp.MustCompile(`^!\[(.*)\]\(\s*([^\s()]+?)(?:#(\d+))?\s*\)$`)
	item     = regexp.MustCompile(`^(?:[-*+]|(\d+)[.)]) +(.*)$`)
	note     = regexp.MustCompile(`^\[\^([\w-]+)\]: *(.*)$`)
	property = regexp.MustCompile(`^([a-z]+): *(.*)$`)
)

// Read takes a text apart. An error says what to change, and where.
func Read(text string) (*Article, error) {
	a := &Article{said: map[string]string{}}
	lines, first := strings.Split(strings.ReplaceAll(strings.TrimPrefix(text, "\ufeff"), "\r\n", "\n"), "\n"), 0
	if strings.TrimSpace(lines[0]) == "---" {
		end := slices.IndexFunc(lines[1:], func(l string) bool { return strings.TrimSpace(l) == "---" })
		if end < 0 {
			return nil, errors.New("the first line is ---, and there is no other one to end what the article says about itself")
		}
		for i, l := range lines[1 : end+1] {
			if strings.TrimSpace(l) == "" {
				continue
			}
			m := property.FindStringSubmatch(strings.TrimSpace(l))
			to := map[string]*string{"title": &a.Title, "summary": &a.Summary, "lang": &a.Lang, "talk": &a.Talk, "address": &a.Address}
			if m == nil || to[m[1]] == nil {
				return nil, fmt.Errorf("line %d: an article says title, summary, lang, talk and address of itself, and not %q", i+2, l)
			}
			*to[m[1]] = strings.Trim(strings.TrimSpace(m[2]), `"`)
		}
		first = end + 2
	}
	var now *block
	add := func(kind, line string) {
		if now == nil || now.kind != kind {
			a.body, now = append(a.body, block{kind: kind}), nil
			now = &a.body[len(a.body)-1]
		}
		now.lines = append(now.lines, line)
	}
	last := "" // the note that a line goes on with
	for i := first; i < len(lines); i++ {
		raw, l := lines[i], strings.TrimSpace(lines[i])
		if strings.HasPrefix(l, "```") {
			now = nil
			start := i
			for i++; i < len(lines) && strings.TrimSpace(lines[i]) != "```"; i++ {
				add("code", lines[i])
			}
			if i == len(lines) {
				return nil, fmt.Errorf("line %d: this code never ends: it needs another ```", start+1)
			}
			now, last = nil, ""
			continue
		}
		if l == "" {
			now, last = nil, ""
			continue
		}
		if m := note.FindStringSubmatch(l); m != nil {
			if _, twice := a.said[m[1]]; twice {
				return nil, fmt.Errorf("line %d: there are two notes called %s", i+1, m[1])
			}
			a.said[m[1]], last, now = m[2], m[1], nil
			continue
		}
		if last != "" {
			a.said[last] += " " + l
			continue
		}
		if m := heading.FindStringSubmatch(l); m != nil {
			if len(m[1]) == 1 {
				if a.Title != "" || len(a.body) > 0 {
					return nil, fmt.Errorf("line %d: an article has one title. Begin the parts of it with ##", i+1)
				}
				a.Title = m[2]
				continue
			}
			now = nil
			add("h"+strconv.Itoa(len(m[1])), m[2])
			now = nil
			continue
		}
		if m := drawing.FindStringSubmatch(l); m != nil {
			step, _ := strconv.Atoi(m[3])
			a.body, now = append(a.body, block{kind: "draw", lines: []string{m[1]}, ref: Ref{File: m[2], Step: step}}), nil
			continue
		}
		if strings.Contains(l, "![") {
			return nil, fmt.Errorf("line %d: a drawing has a line for itself, such as ![What it shows](scenes/a-scene.json)", i+1)
		}
		if m := item.FindStringSubmatch(l); m != nil && (now == nil || now.kind != "p") {
			kind := "ul"
			if m[1] != "" {
				kind = "ol"
			}
			add(kind, m[2])
			continue
		}
		if now != nil && (now.kind == "ul" || now.kind == "ol") && raw != l { // the rest of an item
			now.lines[len(now.lines)-1] += " " + l
			continue
		}
		if q, ok := strings.CutPrefix(l, ">"); ok {
			add("quote", strings.TrimSpace(q))
			continue
		}
		add("p", l)
	}
	if a.Title == "" {
		return nil, errors.New("the article has no title: begin it with # and the title")
	}
	return a, nil
}

// Drawings are the ones it shows, each file once.
func (a *Article) Drawings() (out []string) {
	for _, b := range a.body {
		if b.kind == "draw" && !slices.Contains(out, b.ref.File) {
			out = append(out, b.ref.File)
		}
	}
	return out
}

// Named says if a drawing in the text, or a talk, is the document with this id. A file is called as its document is, in any folder.
func Named(file, id string) bool {
	name := strings.TrimSuffix(path.Clean(file), ".json")
	return name == id || strings.HasSuffix(name, "/"+id)
}

// HTML writes the text. draw gives a drawing, without its caption.
func (a *Article) HTML(draw func(Ref) (string, error)) (string, error) {
	var out strings.Builder
	a.ids = nil
	var wrong error
	in := func(s string) string {
		t, err := a.inline(s)
		wrong = errors.Join(wrong, err)
		return t
	}
	list := func(tag string, lines []string) {
		out.WriteString("<" + tag + ">\n")
		for _, l := range lines {
			out.WriteString("<li>" + in(l) + "</li>\n")
		}
		out.WriteString("</" + tag + ">\n")
	}
	for _, b := range a.body {
		switch b.kind {
		case "draw":
			d, err := draw(b.ref)
			if err != nil {
				return "", err
			}
			out.WriteString("<figure>\n" + d)
			if words := in(b.lines[0]); words != "" {
				out.WriteString("\n<figcaption>" + words + "</figcaption>")
			}
			out.WriteString("\n</figure>\n")
		case "ul", "ol":
			list(b.kind, b.lines)
		case "code":
			out.WriteString("<pre><code>" + html.EscapeString(strings.Join(b.lines, "\n")) + "</code></pre>\n")
		case "quote":
			out.WriteString("<blockquote><p>" + in(strings.Join(b.lines, " ")) + "</p></blockquote>\n")
		default:
			out.WriteString("<" + b.kind + ">" + in(strings.Join(b.lines, " ")) + "</" + b.kind + ">\n")
		}
	}
	if len(a.ids) > 0 {
		out.WriteString("<ol class=\"notes\">\n")
		for i := 0; i < len(a.ids); i++ { // a note can bring another one
			out.WriteString(fmt.Sprintf("<li id=\"note-%s\">%s <a class=\"back\" href=\"#from-%s\" aria-label=\"%d\">↩</a></li>\n", a.ids[i], in(a.said[a.ids[i]]), a.ids[i], i+1))
		}
		out.WriteString("</ol>\n")
	}
	for id := range a.said {
		if !slices.Contains(a.ids, id) {
			wrong = errors.Join(wrong, fmt.Errorf("the note %s is never used: write [^%s] where it belongs", id, id))
		}
	}
	return out.String(), wrong
}

// Plain is a text without its marks, for a title or a description.
func Plain(s string) string {
	s = regexp.MustCompile(`\[\^[\w-]+\]`).ReplaceAllString(s, "")
	s = regexp.MustCompile(`\[([^\]]*)\]\([^)]*\)`).ReplaceAllString(s, "$1")
	return strings.NewReplacer("**", "", "*", "", "`", "").Replace(s)
}

var mark = regexp.MustCompile("`([^`]+)`" + `|\[\^([\w-]+)\]|\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*|<(https?://[^>\s]+)>`)

func (a *Article) inline(s string) (string, error) {
	var out strings.Builder
	var wrong error
	in := func(s string) string {
		t, err := a.inline(s)
		wrong = errors.Join(wrong, err)
		return t
	}
	for {
		at := mark.FindStringSubmatchIndex(s)
		if at == nil {
			break
		}
		out.WriteString(html.EscapeString(s[:at[0]]))
		get := func(n int) string {
			if at[2*n] < 0 {
				return ""
			}
			return s[at[2*n]:at[2*n+1]]
		}
		switch {
		case get(1) != "":
			out.WriteString("<code>" + html.EscapeString(get(1)) + "</code>")
		case get(2) != "":
			id := get(2)
			if _, ok := a.said[id]; !ok {
				return "", fmt.Errorf("there is no note called %s: write it on a line of its own, [^%s]: and what it says", id, id)
			}
			n, first := slices.Index(a.ids, id)+1, ""
			if n == 0 {
				a.ids, first = append(a.ids, id), fmt.Sprintf(` id="from-%s"`, id)
				n = len(a.ids)
			}
			out.WriteString(fmt.Sprintf(`<sup><a%s href="#note-%s">%d</a></sup>`, first, id, n))
		case get(3) != "", get(7) != "":
			to, words := get(4), get(3)
			if get(7) != "" {
				to, words = get(7), get(7)
			}
			u, err := url.Parse(to)
			if err != nil || !slices.Contains([]string{"", "http", "https", "mailto"}, u.Scheme) || u.Scheme == "" && u.Host != "" {
				return "", fmt.Errorf("%s is not an address that a page can link to: use https, or a file beside it", to)
			}
			out.WriteString(`<a href="` + html.EscapeString(to) + `">` + in(words) + "</a>")
		case get(5) != "":
			out.WriteString("<strong>" + in(get(5)) + "</strong>")
		default:
			out.WriteString("<em>" + in(get(6)) + "</em>")
		}
		s = s[at[1]:]
	}
	out.WriteString(html.EscapeString(s))
	return out.String(), wrong
}
