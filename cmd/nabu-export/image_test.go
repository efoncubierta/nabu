package main

import "testing"

func TestImageName(t *testing.T) {
	for _, c := range []struct {
		step int
		at   float64
		tall bool
		want string
	}{{0, -1, false, "a/b-light"}, {2, -1, true, "a/b-2-tall-light"}, {0, 12.5, false, "a/b-12_5s-light"}} {
		if got := imageName("a/b", c.step, c.at, c.tall, "light"); got != c.want {
			t.Errorf("got %s, want %s", got, c.want)
		}
	}
}

func TestChoose(t *testing.T) {
	if got, err := choose("theme", "both", "light", "dark"); err != nil || len(got) != 2 {
		t.Error(got, err)
	}
	if _, err := choose("theme", "blue", "light", "dark"); err == nil {
		t.Error("blue should fail")
	}
}
