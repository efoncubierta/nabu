package store

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/efoncubierta/nabu/api"
)

// The same on both databases. PostgreSQL only runs with NABU_TEST_DATABASE, an empty database.
func TestStore(t *testing.T) {
	for name, where := range map[string]string{"SQLite": "", "PostgreSQL": os.Getenv("NABU_TEST_DATABASE")} {
		t.Run(name, func(t *testing.T) {
			if name == "PostgreSQL" && where == "" {
				t.Skip("needs NABU_TEST_DATABASE")
			}
			folder, ctx := t.TempDir(), t.Context()
			// Two servers start at once on the same empty database.
			var both [2]*Store
			var wg sync.WaitGroup
			for i := range both {
				wg.Go(func() {
					s, err := Open(ctx, where, folder)
					if err != nil {
						t.Error(err)
					}
					both[i] = s
				})
			}
			wg.Wait()
			if t.Failed() {
				t.FailNow()
			}
			defer both[0].Close()
			defer both[1].Close()
			s := both[0].In("one")
			if _, err := s.PutProject(ctx, api.Project{ID: "p", Title: "P", Style: "s", Lang: "en"}); err != nil {
				t.Fatal(err)
			}
			defer both[0].Remove(context.Background(), "one")
			doc := func(text string) api.Document {
				return api.Document{ID: "a/b", Kind: "scene", Content: json.RawMessage(text)}
			}
			if n, err := s.Save(ctx, "p", doc(`{"n":1}`), 0); n != 1 || err != nil {
				t.Fatal(n, err)
			}
			// Many change the same revision, and only one can.
			var won atomic.Int32
			for i := range 12 {
				wg.Go(func() {
					_, err := both[i%2].In("one").Save(ctx, "p", doc(`{"n":2}`), 1)
					var known *api.Error
					if err == nil {
						won.Add(1)
					} else if !errors.As(err, &known) || known.Code != "conflict" {
						t.Error(err)
					}
				})
			}
			wg.Wait()
			if won.Load() != 1 {
				t.Errorf("%d changes to one revision were saved", won.Load())
			}
			// Removed, it can still be read as it was, and saved again after what it had.
			if _, err := s.Save(ctx, "p", doc(""), 2); err != nil {
				t.Fatal(err)
			}
			if _, err := s.Document(ctx, "p", "a/b", 0); err == nil {
				t.Error("it is still there")
			}
			if d, err := s.Document(ctx, "p", "a/b", 1); err != nil || string(d.Content) != `{"n":1}` {
				t.Error(string(d.Content), err)
			}
			if n, err := s.Save(ctx, "p", doc(`{"n":4}`), 0); n != 4 || err != nil {
				t.Error(n, err)
			}
			if r, err := s.Revisions(ctx, "p", "a/b"); err != nil || len(r) != 4 || !r[1].Removed {
				t.Error(r, err)
			}
			// Kits are kept the same way, and an old revision stays as it was.
			kit := func(base, text string) api.Kit {
				return api.Kit{ID: "k", Title: "K", Base: base, Content: json.RawMessage(text)}
			}
			for i, k := range []api.Kit{kit("one", `{"base":"one"}`), kit("two", `{"base":"two"}`)} {
				if n, err := s.SaveKit(ctx, k, i); n != i+1 || err != nil {
					t.Fatal(n, err)
				}
			}
			if _, err := s.SaveKit(ctx, kit("one", `{}`), 1); err == nil {
				t.Error("an old kit was saved over a new one")
			}
			if k, err := s.Kit(ctx, "k", 1); err != nil || k.Base != "one" || string(k.Content) != `{"base":"one"}` {
				t.Error(k, err)
			}
			if all, err := s.Kits(ctx); err != nil || len(all) != 1 || all[0].Revision != 2 {
				t.Error(all, err)
			}
			if err := both[0].Remove(ctx, "one"); err != nil {
				t.Error(err)
			}
			if _, err := s.Kit(ctx, "k", 1); err == nil {
				t.Error("a workspace went and its kit stayed")
			}
		})
	}
}

// What was saved before there were workspaces is in the default one, with its history.
func TestOldWorkIsInTheDefaultWorkspace(t *testing.T) {
	t.Run("SQLite", func(t *testing.T) { old(t, "") })
	t.Run("PostgreSQL", func(t *testing.T) {
		where := os.Getenv("NABU_TEST_DATABASE")
		if where == "" {
			t.Skip("needs NABU_TEST_DATABASE")
		}
		s, err := Open(t.Context(), where, "")
		if err != nil {
			t.Fatal(err)
		}
		defer s.Close()
		if _, err := s.db.Exec(`CREATE SCHEMA old_work`); err != nil {
			t.Fatal(err)
		}
		defer s.db.Exec(`DROP SCHEMA old_work CASCADE`)
		old(t, where+"&search_path=old_work")
	})
}

func old(t *testing.T, where string) {
	folder, ctx := t.TempDir(), t.Context()
	now := migrations
	migrations = now[:2]
	old, err := Open(ctx, where, folder)
	migrations = now
	if err != nil {
		t.Fatal(err)
	}
	for _, one := range []string{
		`INSERT INTO projects VALUES ('p', 'P', 'clean', 'en', '', '')`, `INSERT INTO documents VALUES ('p', 'd', 'scene', '', 0, 2, 0, '')`,
		`INSERT INTO revisions VALUES ('p', 'd', 1, '{"n":1}', '')`, `INSERT INTO revisions VALUES ('p', 'd', 2, '{"n":2}', '')`,
		`INSERT INTO kits VALUES ('k', 'K', '', 'clean', 0, 1, 0, '')`, `INSERT INTO kit_revisions VALUES ('k', 1, '{"base":"clean"}', '')`,
	} {
		if _, err := old.db.ExecContext(ctx, one); err != nil {
			t.Fatal(err)
		}
	}
	old.Close()
	s, err := Open(ctx, where, folder)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	d := s.In(Default)
	if x, err := d.Document(ctx, "p", "d", 1); err != nil || string(x.Content) != `{"n":1}` {
		t.Error(string(x.Content), err)
	}
	if x, err := d.Document(ctx, "p", "d", 0); err != nil || x.Revision != 2 {
		t.Error(x, err)
	}
	if k, err := d.Kit(ctx, "k", 0); err != nil || k.Revision != 1 {
		t.Error(k, err)
	}
	if err := d.RemoveProject(ctx, "p"); err != nil {
		t.Error(err)
	}
	if _, err := d.Document(ctx, "p", "d", 1); err == nil {
		t.Error("a project went and its history stayed")
	}
}

func TestTheFolderCanBeRelative(t *testing.T) {
	t.Chdir(t.TempDir())
	s, err := Open(t.Context(), "", "data")
	if err != nil {
		t.Fatal(err)
	}
	s.Close()
}

// Going to another database brings every version, leaves the old one alone, and never mixes with other work.
func TestCopy(t *testing.T) {
	for name, where := range map[string]string{"SQLite": "", "PostgreSQL": os.Getenv("NABU_TEST_DATABASE")} {
		t.Run(name, func(t *testing.T) {
			ctx, folder := t.Context(), t.TempDir()
			if name == "PostgreSQL" {
				if where == "" {
					t.Skip("needs NABU_TEST_DATABASE")
				}
				admin, err := Open(ctx, where, "")
				if err != nil {
					t.Fatal(err)
				}
				defer admin.Close()
				if _, err := admin.db.Exec(`CREATE SCHEMA copied`); err != nil {
					t.Fatal(err)
				}
				defer admin.db.Exec(`DROP SCHEMA copied CASCADE`)
				where += "&search_path=copied"
			}
			from, err := Open(ctx, "", folder)
			if err != nil {
				t.Fatal(err)
			}
			defer from.Close() // it is open all the time, as when a server uses it
			for _, one := range []string{
				`INSERT INTO projects VALUES ('w', 'p', 'Año “nuevo”', 'clean', 'es', '', '2026-01-02T03:04:05Z')`, `INSERT INTO documents VALUES ('w', 'p', 'd', 'scene', '', 3, 2, 1, '2026-01-03T00:00:00Z')`,
				`INSERT INTO revisions VALUES ('w', 'p', 'd', 1, '{"n":1}', '2026-01-02T00:00:00Z')`, `INSERT INTO revisions VALUES ('w', 'p', 'd', 2, '', '2026-01-03T00:00:00Z')`,
				`INSERT INTO kits VALUES ('w', 'k', 'K', '', 'clean', 0, 1, 0, '2026-01-01T00:00:00Z')`, `INSERT INTO kit_revisions VALUES ('w', 'k', 1, '{"base":"clean"}', '2026-01-01T00:00:00Z')`,
			} {
				if _, err := from.db.Exec(one); err != nil {
					t.Fatal(err)
				}
			}
			to, err := Open(ctx, where, t.TempDir())
			if err != nil {
				t.Fatal(err)
			}
			defer to.Close()
			for range 2 { // again, and nothing changes
				if n, err := to.Copy(ctx, folder); n != 1 || err != nil {
					t.Fatal(n, err)
				}
			}
			w := to.In("w")
			if d, err := w.Document(ctx, "p", "d", 1); err != nil || string(d.Content) != `{"n":1}` || d.Updated != "2026-01-02T00:00:00Z" || d.Problems != 3 {
				t.Error(d, err)
			}
			if _, err := w.Document(ctx, "p", "d", 0); err == nil {
				t.Error("what was removed came back")
			}
			if n, err := w.Save(ctx, "p", api.Document{ID: "d", Kind: "scene", Content: json.RawMessage(`{"n":3}`)}, 0); n != 3 || err != nil {
				t.Error(n, err)
			}
			if _, err := to.Copy(ctx, folder); err == nil {
				t.Error("it was copied over other work")
			}
			if d, err := w.Document(ctx, "p", "d", 0); err != nil || string(d.Content) != `{"n":3}` {
				t.Error(d, err)
			}
			if r, err := from.In("w").Revisions(ctx, "p", "d"); err != nil || len(r) != 2 {
				t.Error("the old one changed", r, err)
			}
		})
	}
}
