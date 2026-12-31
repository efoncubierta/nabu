package article

import (
	"fmt"
	"strings"
	"testing"
)

func page(t *testing.T, text string) (*Article, string, error) {
	t.Helper()
	a, err := Read(text)
	if err != nil {
		return nil, "", err
	}
	h, err := a.HTML(func(r Ref) (string, error) { return fmt.Sprintf("[%s %d]", r.File, r.Step), nil })
	return a, h, err
}

func TestAText(t *testing.T) {
	a, h, err := page(t, "---\ntitle: \"The Moon\"\nsummary: It is far.\ntalk: decks/talk.json\n---\n\nOne *thing*[^a] and\nanother **one**.\n\n![A *row*](scenes/row.json#2)\n\n## Do it\n\n1. Take `a coin`.\n2. Walk,\n   and stop.\n\n- x\n- y\n\n> Said.\n\nAgain[^a], [here](https://example.org/a?b=1&c=2) and [slides](talk.html).\n\n[^a]: NASA, <https://nasa.gov/>\n  and more.\n")
	if err != nil {
		t.Fatal(err)
	}
	if a.Title != "The Moon" || a.Summary != "It is far." || a.Talk != "decks/talk.json" || strings.Join(a.Drawings(), ",") != "scenes/row.json" {
		t.Errorf("%+v %v", a, a.Drawings())
	}
	for _, want := range []string{"<p>One <em>thing</em><sup><a id=\"from-a\" href=\"#note-a\">1</a></sup> and another <strong>one</strong>.</p>", "<figure>\n[scenes/row.json 2]\n<figcaption>A <em>row</em></figcaption>\n</figure>", "<h2>Do it</h2>", "<ol>\n<li>Take <code>a coin</code>.</li>\n<li>Walk, and stop.</li>\n</ol>", "<ul>\n<li>x</li>\n<li>y</li>\n</ul>", "<blockquote><p>Said.</p></blockquote>", "Again<sup><a href=\"#note-a\">1</a></sup>, <a href=\"https://example.org/a?b=1&amp;c=2\">here</a>", `<a href="talk.html">slides</a>`, `<li id="note-a">NASA, <a href="https://nasa.gov/">https://nasa.gov/</a> and more. <a class="back" href="#from-a"`} {
		if !strings.Contains(h, want) {
			t.Errorf("no %s in\n%s", want, h)
		}
	}
}

// A page that somebody opens never runs what a text brought.
func TestATextBringsNoCode(t *testing.T) {
	_, h, err := page(t, "# <b>T</b>\n\n<script>alert(1)</script> & `<i>` ![](x\"onload=1.json)")
	if err == nil {
		t.Error("a drawing in the middle of a line was let through")
	}
	_, h, err = page(t, "# T\n\n<script>alert(1)</script> & `<i>` **<img src=x>** [\"><b>](a\"b)\n\n```\n</code><script>\n```\n")
	if err != nil || strings.Contains(h, "<script") || strings.Contains(h, "<img") || strings.Contains(h, "<b>") || strings.Contains(h, `a"b`) {
		t.Errorf("%v\n%s", err, h)
	}
	for _, to := range []string{"javascript:alert(1)", "JAVASCRIPT:alert`1`", "data:text/html,x", "//elsewhere.org/x"} {
		if _, h, err := page(t, "# T\n\n[x]("+to+")"); err == nil && strings.Contains(h, "href") {
			t.Errorf("%s: %s", to, h)
		}
	}
}

func TestWhatIsWrongSaysWhere(t *testing.T) {
	for text, want := range map[string]string{
		"Only words.":                     "has no title",
		"---\ntitle: T\n":                 "no other one",
		"---\ntitle: T\ncolour: red\n---": "line 3",
		"# T\n\n# U":                      "one title",
		"# T\n\nx[^a]":                    "no note called a",
		"# T\n\nx\n\n[^a]: y":             "never used",
		"# T\n\n[^a]: y\n[^a]: z":         "line 4",
		"# T\n\n```\nx":                   "line 3",
	} {
		if _, _, err := page(t, text); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%q: %v", text, err)
		}
	}
}

func TestAFileIsCalledAsItsDocument(t *testing.T) {
	for _, c := range []struct {
		file, id string
		is       bool
	}{{"scenes/row.json", "row", true}, {"../scenes/water/row.json", "water/row", true}, {"row", "row", true}, {"scenes/arrow.json", "row", false}, {"row.json", "water/row", false}} {
		if Named(c.file, c.id) != c.is {
			t.Errorf("%s, %s", c.file, c.id)
		}
	}
}
