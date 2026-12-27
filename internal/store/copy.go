package store

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
)

// tables has everything that is kept, with parents before children.
var tables = []struct{ name, columns string }{
	{"projects", "workspace, id, title, style, lang, words, updated"},
	{"documents", "workspace, project, id, kind, about, problems, revision, removed, updated"},
	{"revisions", "workspace, project, id, revision, body, updated"},
	{"kits", "workspace, id, title, about, base, problems, revision, removed, updated"},
	{"kit_revisions", "workspace, id, revision, body, updated"},
}

// Copy puts what a folder keeps in SQLite into this store, with every version and date. The folder is only read, also
// while a server uses it. It is all or nothing. A store that has the same already is left as it is, so it can be done
// again, and one that has anything else is refused. It gives how many documents there are.
func (s *Store) Copy(ctx context.Context, folder string) (int, error) {
	file, err := filepath.Abs(filepath.Join(folder, "nabu.db"))
	if err != nil {
		return 0, err
	}
	if _, err := os.Stat(file); err != nil {
		return 0, err
	}
	temp, err := os.MkdirTemp("", "nabu-copy-")
	if err != nil {
		return 0, err
	}
	defer os.RemoveAll(temp)
	// A copy of its own first: an old folder has to be brought up to date before it can be read, and it isn't ours to change.
	at := url.URL{Scheme: "file", Path: file, RawQuery: "mode=ro&_pragma=busy_timeout(10000)"}
	was, err := sql.Open("sqlite", at.String())
	if err != nil {
		return 0, err
	}
	_, err = was.ExecContext(ctx, `VACUUM INTO ?`, filepath.Join(temp, "nabu.db"))
	if err := errors.Join(err, was.Close()); err != nil {
		return 0, fmt.Errorf("%s can't be read: %w", file, err)
	}
	from, err := Open(ctx, "", temp)
	if err != nil {
		return 0, err
	}
	defer from.Close()
	documents := 0
	err = s.in(ctx, func(tx *sql.Tx) error {
		if s.pg { // nobody saves in between
			if _, err := tx.ExecContext(ctx, `LOCK TABLE projects, documents, revisions, kits, kit_revisions IN EXCLUSIVE MODE`); err != nil {
				return err
			}
		}
		var all [][][]any
		same, empty := true, true
		for _, t := range tables {
			rows, err := read(ctx, from.db, t.name, t.columns)
			if err != nil {
				return err
			}
			there, err := read(ctx, tx, t.name, t.columns)
			if err != nil {
				return err
			}
			all, same, empty = append(all, rows), same && equal(rows, there), empty && len(there) == 0
		}
		documents = len(all[1])
		if same {
			return nil
		}
		if !empty {
			return errors.New("the database has other work in it already. Copy to an empty one")
		}
		for i, t := range tables {
			add, err := tx.PrepareContext(ctx, s.q(`INSERT INTO `+t.name+` (`+t.columns+`) VALUES (?`+strings.Repeat(", ?", strings.Count(t.columns, ","))+`)`))
			if err != nil {
				return err
			}
			for _, row := range all[i] {
				if _, err := add.ExecContext(ctx, row...); err != nil {
					return err
				}
			}
			if err := add.Close(); err != nil {
				return err
			}
			there, err := read(ctx, tx, t.name, t.columns)
			if err != nil {
				return err
			}
			if !equal(all[i], there) {
				return fmt.Errorf("the copy of %s is not the same, so nothing was copied", t.name)
			}
		}
		return nil
	})
	return documents, err
}

func read(ctx context.Context, from interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}, table, columns string) ([][]any, error) {
	rows, err := from.QueryContext(ctx, `SELECT `+columns+` FROM `+table)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out [][]any
	for rows.Next() {
		row := make([]any, strings.Count(columns, ",")+1)
		to := make([]any, len(row))
		for i := range row {
			to[i] = &row[i]
		}
		if err := rows.Scan(to...); err != nil {
			return nil, err
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

// equal compares without the order, because each database sorts letters in its own way.
func equal(a, b [][]any) bool {
	marks := func(rows [][]any) []string {
		out := make([]string, len(rows))
		for i, row := range rows {
			h := sha256.New()
			for _, x := range row {
				fmt.Fprintf(h, "%q ", fmt.Sprint(x))
			}
			out[i] = string(h.Sum(nil))
		}
		slices.Sort(out)
		return out
	}
	return slices.Equal(marks(a), marks(b))
}
