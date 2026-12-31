package chrome

import (
	"errors"
	"strings"
	"testing"
	"time"
)

// A page that comes to the front makes Chrome draw the edges in the others in another way, and the same request has to give the same picture.
func TestANewPageChangesNoOther(t *testing.T) {
	if _, err := Find(""); err != nil {
		t.Skip(err)
	}
	c, err := Start("")
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	const empty = "data:text/html,<p>x"
	first, err := c.Blank(t.Context(), empty, Size{800, 600, 1})
	if err != nil {
		t.Fatal(err)
	}
	seen := func() (state string) {
		if err := first.Eval(t.Context(), "document.visibilityState", &state); err != nil {
			t.Fatal(err)
		}
		return state
	}
	alone := seen()
	if _, err := c.Blank(t.Context(), empty, Size{800, 600, 1}); err != nil {
		t.Fatal(err)
	}
	if now := seen(); now != alone {
		t.Errorf("it was %s, and one more page made it %s", alone, now)
	}
	if _, err := c.Closed(t.Context(), empty); err != nil {
		t.Fatal(err)
	}
	if now := seen(); now != alone {
		t.Errorf("it was %s, and a closed page made it %s", alone, now)
	}
}

// Chrome stops reading a message of more than 100 MB, and whoever writes it would wait for ever, with everybody else behind.
func TestAMessageThatIsTooLargeIsNotSent(t *testing.T) {
	if _, err := Find(""); err != nil {
		t.Skip(err)
	}
	c, err := Start("")
	if err != nil {
		t.Fatal(err)
	}
	p, err := c.Blank(t.Context(), "about:blank", Size{800, 600, 1})
	if err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() { done <- p.Eval(t.Context(), "'"+strings.Repeat("x", 101<<20)+"'.length", nil) }()
	select {
	case err := <-done:
		if err == nil {
			t.Error("it was sent")
		}
	case <-time.After(10 * time.Second):
		c.cmd.Process.Kill()
		t.Fatal("it waits for ever")
	}
	var two int
	if err := p.Eval(t.Context(), "1 + 1", &two); err != nil || two != 2 {
		t.Errorf("the next one: %v", err)
	}
	c.Close()
}

// Most containers don't let it make its sandbox. The browser says so and closes, and whoever waits has to hear why.
func TestWhyABrowserClosed(t *testing.T) {
	w := &words{}
	w.Write([]byte("[1:1:FATAL:zygote_host_impl_linux.cc] No usable sandbox! If this is"))
	if err := w.why(); !errors.Is(err, ErrClosed) || !strings.Contains(err.Error(), "NABU_CHROME_SANDBOX=off") {
		t.Error(err)
	}
	if err := (&words{}).why(); err != ErrClosed {
		t.Error(err)
	}
}
