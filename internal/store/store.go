// Package store keeps workspaces: projects, kits and every version of them, in SQLite or PostgreSQL.
package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/api"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

// Store is one database. Several servers can use the same one.
type Store struct {
	db *sql.DB
	pg bool
	// Current brings a document or a kit to the format of today when it is read. What is kept stays as it was saved.
	Current func(context.Context, json.RawMessage) (json.RawMessage, error)
}

// Each entry is applied once, in order. Never change one that has been released: add another.
var migrations = []string{
	`CREATE TABLE projects (
		id TEXT PRIMARY KEY, title TEXT NOT NULL, style TEXT NOT NULL, lang TEXT NOT NULL, words TEXT NOT NULL, updated TEXT NOT NULL
	);
	CREATE TABLE documents (
		project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, id TEXT NOT NULL,
		kind TEXT NOT NULL, about TEXT NOT NULL, problems INTEGER NOT NULL, revision INTEGER NOT NULL, removed INTEGER NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (project, id)
	);
	CREATE TABLE revisions (
		project TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (project, id, revision), FOREIGN KEY (project, id) REFERENCES documents(project, id) ON DELETE CASCADE
	);`,
	`CREATE TABLE kits (
		id TEXT PRIMARY KEY, title TEXT NOT NULL, about TEXT NOT NULL, base TEXT NOT NULL,
		problems INTEGER NOT NULL, revision INTEGER NOT NULL, removed INTEGER NOT NULL, updated TEXT NOT NULL
	);
	CREATE TABLE kit_revisions (
		id TEXT NOT NULL REFERENCES kits(id) ON DELETE CASCADE, revision INTEGER NOT NULL, body TEXT NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (id, revision)
	);`,
	// Workspaces. What there was goes to the default one. New tables, because SQLite can't change a key; children go first, so that nothing cascades.
	`ALTER TABLE projects RENAME TO old_projects;
	ALTER TABLE documents RENAME TO old_documents;
	ALTER TABLE revisions RENAME TO old_revisions;
	ALTER TABLE kits RENAME TO old_kits;
	ALTER TABLE kit_revisions RENAME TO old_kit_revisions;
	CREATE TABLE projects (
		workspace TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, style TEXT NOT NULL, lang TEXT NOT NULL, words TEXT NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (workspace, id)
	);
	CREATE TABLE documents (
		workspace TEXT NOT NULL, project TEXT NOT NULL, id TEXT NOT NULL,
		kind TEXT NOT NULL, about TEXT NOT NULL, problems INTEGER NOT NULL, revision INTEGER NOT NULL, removed INTEGER NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (workspace, project, id), FOREIGN KEY (workspace, project) REFERENCES projects(workspace, id) ON DELETE CASCADE
	);
	CREATE TABLE revisions (
		workspace TEXT NOT NULL, project TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (workspace, project, id, revision), FOREIGN KEY (workspace, project, id) REFERENCES documents(workspace, project, id) ON DELETE CASCADE
	);
	CREATE TABLE kits (
		workspace TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, about TEXT NOT NULL, base TEXT NOT NULL,
		problems INTEGER NOT NULL, revision INTEGER NOT NULL, removed INTEGER NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (workspace, id)
	);
	CREATE TABLE kit_revisions (
		workspace TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL, updated TEXT NOT NULL,
		PRIMARY KEY (workspace, id, revision), FOREIGN KEY (workspace, id) REFERENCES kits(workspace, id) ON DELETE CASCADE
	);
	INSERT INTO projects SELECT 'default', id, title, style, lang, words, updated FROM old_projects;
	INSERT INTO documents SELECT 'default', project, id, kind, about, problems, revision, removed, updated FROM old_documents;
	INSERT INTO revisions SELECT 'default', project, id, revision, body, updated FROM old_revisions;
	INSERT INTO kits SELECT 'default', id, title, about, base, problems, revision, removed, updated FROM old_kits;
	INSERT INTO kit_revisions SELECT 'default', id, revision, body, updated FROM old_kit_revisions;
	DROP TABLE old_revisions;
	DROP TABLE old_documents;
	DROP TABLE old_projects;
	DROP TABLE old_kit_revisions;
	DROP TABLE old_kits;`,
}

// Default is the workspace of whoever names none.
const Default = "default"

// Workspace is a closed room in the store. Everything that is read or changed goes through one, so nobody can forget to say which.
type Workspace struct {
	*Store
	id string
}

func (s *Store) In(id string) *Workspace { return &Workspace{s, id} }

// Workspaces lists the ones with something in them. Nobody makes one: it is there when something is saved in it.
func (s *Store) Workspaces(ctx context.Context) ([]api.Workspace, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT workspace, SUM(project), SUM(kit) FROM (
		SELECT workspace, 1 AS project, 0 AS kit FROM projects UNION ALL SELECT workspace, 0, 1 - removed FROM kits) AS everything GROUP BY workspace ORDER BY workspace`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []api.Workspace{}
	for rows.Next() {
		var w api.Workspace
		if err := rows.Scan(&w.ID, &w.Projects, &w.Kits); err != nil {
			return nil, err
		}
		out = append(out, w)
	}
	return out, rows.Err()
}

// Remove takes a workspace away with everything in it. There is no way back.
func (s *Store) Remove(ctx context.Context, id string) error {
	return s.in(ctx, func(tx *sql.Tx) error {
		var gone int64
		for _, table := range []string{"projects", "kits"} { // the rest goes with them
			r, err := tx.ExecContext(ctx, s.q(`DELETE FROM `+table+` WHERE workspace = ?`), id)
			if err != nil {
				return err
			}
			n, _ := r.RowsAffected()
			gone += n
		}
		if gone == 0 {
			return missing("workspace", id)
		}
		return nil
	})
}

// Open connects to where, a postgres:// address, or to a SQLite file in folder if it is empty.
func Open(ctx context.Context, where, folder string) (*Store, error) {
	s := &Store{pg: strings.HasPrefix(where, "postgres://") || strings.HasPrefix(where, "postgresql://")}
	var err error
	switch {
	case s.pg:
		s.db, err = sql.Open("pgx", where)
	case where != "":
		return nil, errors.New("the database has to be a postgres:// address; without one, Nabu keeps a SQLite file in its data folder")
	default:
		if folder, err = filepath.Abs(folder); err != nil {
			return nil, err
		}
		if err := os.MkdirAll(folder, 0o700); err != nil {
			return nil, err
		}
		file := url.URL{Scheme: "file", Path: filepath.Join(folder, "nabu.db"), RawQuery: "_pragma=busy_timeout(10000)&_pragma=journal_mode(WAL)&_pragma=foreign_keys(1)&_txlock=immediate"}
		s.db, err = sql.Open("sqlite", file.String())
	}
	if err != nil {
		return nil, err
	}
	s.db.SetMaxOpenConns(8)
	s.db.SetConnMaxIdleTime(time.Minute)
	err = s.migrate(ctx)
	// Two servers can start at once on a new SQLite file, and it does not wait while the other one sets it up.
	for end := time.Now().Add(10 * time.Second); err != nil && !s.pg && strings.Contains(err.Error(), "SQLITE_BUSY") && time.Now().Before(end); err = s.migrate(ctx) {
		time.Sleep(20 * time.Millisecond)
	}
	if err != nil {
		s.db.Close()
		return nil, fmt.Errorf("the database can't be used: %w", err)
	}
	return s, nil
}

func (s *Store) Close() error                   { return s.db.Close() }
func (s *Store) Ping(ctx context.Context) error { return s.db.PingContext(ctx) }

// q writes the places for values the way the database wants them.
func (s *Store) q(text string) string {
	if !s.pg {
		return text
	}
	var b strings.Builder
	n := 0
	for _, c := range text {
		if c == '?' {
			n++
			fmt.Fprintf(&b, "$%d", n)
		} else {
			b.WriteRune(c)
		}
	}
	return b.String()
}

func (s *Store) in(ctx context.Context, do func(*sql.Tx) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := do(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func (s *Store) migrate(ctx context.Context) error {
	return s.in(ctx, func(tx *sql.Tx) error {
		if s.pg { // two servers may start at once
			if _, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(6262801)`); err != nil {
				return err
			}
		}
		if _, err := tx.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS nabu_version (version INTEGER NOT NULL)`); err != nil {
			return err
		}
		var at int
		if err := tx.QueryRowContext(ctx, `SELECT COALESCE(MAX(version), 0) FROM nabu_version`).Scan(&at); err != nil {
			return err
		}
		if at > len(migrations) {
			return errors.New("it was made by a newer version of Nabu")
		}
		for i := at; i < len(migrations); i++ {
			for _, one := range strings.Split(migrations[i], ";") {
				if strings.TrimSpace(one) == "" {
					continue
				}
				if _, err := tx.ExecContext(ctx, one); err != nil {
					return err
				}
			}
			if _, err := tx.ExecContext(ctx, s.q(`INSERT INTO nabu_version (version) VALUES (?)`), i+1); err != nil {
				return err
			}
		}
		return nil
	})
}

func now() string { return time.Now().UTC().Format(time.RFC3339) }

func missing(what, id string) error {
	return &api.Error{Status: 404, Code: "not-found", Message: "there is no " + what + " called " + id}
}

const projectColumns = `id, title, style, lang, words, updated`

func project(row interface{ Scan(...any) error }) (p api.Project, err error) {
	var words string
	err = row.Scan(&p.ID, &p.Title, &p.Style, &p.Lang, &words, &p.Updated)
	if words != "" {
		p.Words = json.RawMessage(words)
	}
	return p, err
}

func (s *Workspace) Projects(ctx context.Context) ([]api.Project, error) {
	rows, err := s.db.QueryContext(ctx, s.q(`SELECT `+projectColumns+` FROM projects WHERE workspace = ? ORDER BY id`), s.id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []api.Project{}
	for rows.Next() {
		p, err := project(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *Workspace) Project(ctx context.Context, id string) (api.Project, error) {
	p, err := project(s.db.QueryRowContext(ctx, s.q(`SELECT `+projectColumns+` FROM projects WHERE workspace = ? AND id = ?`), s.id, id))
	if errors.Is(err, sql.ErrNoRows) {
		err = missing("project", id)
	}
	return p, err
}

// PutProject makes a project, or changes what it says about itself.
func (s *Workspace) PutProject(ctx context.Context, p api.Project) (api.Project, error) {
	p.Updated = now()
	_, err := s.db.ExecContext(ctx, s.q(`INSERT INTO projects (workspace, `+projectColumns+`) VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (workspace, id) DO UPDATE SET title = excluded.title, style = excluded.style, lang = excluded.lang, words = excluded.words, updated = excluded.updated`),
		s.id, p.ID, p.Title, p.Style, p.Lang, string(p.Words), p.Updated)
	return p, err
}

// RemoveProject removes a project and all its history. There is no way back.
func (s *Workspace) RemoveProject(ctx context.Context, id string) error {
	r, err := s.db.ExecContext(ctx, s.q(`DELETE FROM projects WHERE workspace = ? AND id = ?`), s.id, id)
	if err != nil {
		return err
	}
	if n, _ := r.RowsAffected(); n == 0 {
		return missing("project", id)
	}
	return nil
}

// Documents lists what a project has, without the contents.
func (s *Workspace) Documents(ctx context.Context, project string) ([]api.Document, error) {
	rows, err := s.db.QueryContext(ctx, s.q(`SELECT id, kind, about, problems, revision, updated FROM documents WHERE workspace = ? AND project = ? AND removed = 0 ORDER BY id`), s.id, project)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []api.Document{}
	for rows.Next() {
		var d api.Document
		if err := rows.Scan(&d.ID, &d.Kind, &d.About, &d.Problems, &d.Revision, &d.Updated); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// Document gives one document. Revision 0 is the last one. An old one can be read after the document is removed.
func (s *Workspace) Document(ctx context.Context, project, id string, revision int) (d api.Document, err error) {
	var body string
	err = s.db.QueryRowContext(ctx, s.q(`SELECT d.id, d.kind, d.about, d.problems, r.revision, r.updated, r.body FROM documents d JOIN revisions r ON r.workspace = d.workspace AND r.project = d.project AND r.id = d.id
		WHERE d.workspace = ? AND d.project = ? AND d.id = ? AND ((? = 0 AND r.revision = d.revision AND d.removed = 0) OR r.revision = ?)`), s.id, project, id, revision, revision).
		Scan(&d.ID, &d.Kind, &d.About, &d.Problems, &d.Revision, &d.Updated, &body)
	if errors.Is(err, sql.ErrNoRows) || err == nil && body == "" {
		if revision > 0 {
			return d, missing("revision", fmt.Sprintf("%d of %s", revision, id))
		}
		return d, missing("document", id)
	}
	if err != nil {
		return d, err
	}
	d.Content, err = s.current(ctx, body)
	return d, err
}

// Revisions lists the versions of a document, the last one first.
func (s *Workspace) Revisions(ctx context.Context, project, id string) ([]api.Revision, error) {
	return s.revisions(ctx, "document", id, `revisions WHERE workspace = ? AND project = ? AND id = ?`, s.id, project, id)
}

func (s *Workspace) revisions(ctx context.Context, what, id, from string, key ...any) ([]api.Revision, error) {
	rows, err := s.db.QueryContext(ctx, s.q(`SELECT revision, updated, CASE WHEN body = '' THEN 1 ELSE 0 END FROM `+from+` ORDER BY revision DESC`), key...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []api.Revision{}
	for rows.Next() {
		var r api.Revision
		var gone int
		if err := rows.Scan(&r.Revision, &r.Updated, &gone); err != nil {
			return nil, err
		}
		r.Removed = gone == 1
		out = append(out, r)
	}
	if len(out) == 0 && rows.Err() == nil {
		return nil, missing(what, id)
	}
	return out, rows.Err()
}

// Save adds a version of a document. base is the revision it was made from, and 0 if it is new. If somebody was
// faster, nothing is saved. No content removes the document, and keeps its history.
func (s *Workspace) Save(ctx context.Context, project string, d api.Document, base int) (int, error) {
	return s.save(ctx, "document", d.ID, base, len(d.Content) == 0, `documents WHERE workspace = ? AND project = ? AND id = ?`, []any{s.id, project, d.ID},
		`INSERT INTO documents (kind, about, problems, revision, removed, updated, workspace, project, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
		`UPDATE documents SET kind = ?, about = ?, problems = ?, revision = ?, removed = ?, updated = ? WHERE workspace = ? AND project = ? AND id = ?`, []any{d.Kind, d.About, d.Problems},
		`INSERT INTO revisions (workspace, project, id, revision, body, updated) VALUES (?, ?, ?, ?, ?, ?)`, string(d.Content))
}

// save is the same for everything that has versions. about are the first columns of insert and update; then come revision, removed, updated and the key.
func (s *Workspace) save(ctx context.Context, what, id string, base int, gone bool, from string, key []any, insert, update string, about []any, version, body string) (int, error) {
	next := 0
	err := s.in(ctx, func(tx *sql.Tx) error {
		var at, removed int
		lock := ""
		if s.pg {
			lock = " FOR UPDATE"
		}
		err := tx.QueryRowContext(ctx, s.q(`SELECT revision, removed FROM `+from+lock), key...).Scan(&at, &removed)
		fresh := errors.Is(err, sql.ErrNoRows)
		if err != nil && !fresh {
			return err
		}
		there := at
		if removed == 1 {
			there = 0
		}
		if there != base {
			return conflict(id, there, base)
		}
		if there == 0 && gone {
			return missing(what, id)
		}
		next = at + 1
		off, when := 0, now()
		if gone {
			off = 1
		}
		how := update
		if fresh {
			how = insert
		}
		r, err := tx.ExecContext(ctx, s.q(how), slices.Concat(about, []any{next, off, when}, key)...)
		if err != nil {
			return err
		}
		if n, _ := r.RowsAffected(); n == 0 { // two were new at once
			return conflict(id, 1, base)
		}
		_, err = tx.ExecContext(ctx, s.q(version), slices.Concat(key, []any{next, body, when})...)
		return err
	})
	return next, err
}

// current is where everything that was saved is read.
func (s *Workspace) current(ctx context.Context, body string) (json.RawMessage, error) {
	if s.Current == nil {
		return json.RawMessage(body), nil
	}
	return s.Current(ctx, json.RawMessage(body))
}

// Kits lists the kits, without the contents.
func (s *Workspace) Kits(ctx context.Context) ([]api.Kit, error) {
	rows, err := s.db.QueryContext(ctx, s.q(`SELECT id, title, about, base, problems, revision, updated FROM kits WHERE workspace = ? AND removed = 0 ORDER BY id`), s.id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []api.Kit{}
	for rows.Next() {
		var k api.Kit
		if err := rows.Scan(&k.ID, &k.Title, &k.About, &k.Base, &k.Problems, &k.Revision, &k.Updated); err != nil {
			return nil, err
		}
		out = append(out, k)
	}
	return out, rows.Err()
}

// Kit gives one kit. Revision 0 is the last one. What it says about itself is always from the last one, except its base.
func (s *Workspace) Kit(ctx context.Context, id string, revision int) (k api.Kit, err error) {
	var body string
	err = s.db.QueryRowContext(ctx, s.q(`SELECT k.id, k.title, k.about, k.problems, r.revision, r.updated, r.body FROM kits k JOIN kit_revisions r ON r.workspace = k.workspace AND r.id = k.id
		WHERE k.workspace = ? AND k.id = ? AND ((? = 0 AND r.revision = k.revision AND k.removed = 0) OR r.revision = ?)`), s.id, id, revision, revision).
		Scan(&k.ID, &k.Title, &k.About, &k.Problems, &k.Revision, &k.Updated, &body)
	if errors.Is(err, sql.ErrNoRows) || err == nil && body == "" {
		if revision > 0 {
			return k, missing("revision", fmt.Sprintf("%d of %s", revision, id))
		}
		return k, missing("kit", id)
	}
	if err != nil {
		return k, err
	}
	if k.Content, err = s.current(ctx, body); err != nil {
		return k, err
	}
	return k, json.Unmarshal(k.Content, &struct{ Base *string }{&k.Base})
}

func (s *Workspace) KitRevisions(ctx context.Context, id string) ([]api.Revision, error) {
	return s.revisions(ctx, "kit", id, `kit_revisions WHERE workspace = ? AND id = ?`, s.id, id)
}

// SaveKit adds a version of a kit, by the same rules as Save.
func (s *Workspace) SaveKit(ctx context.Context, k api.Kit, base int) (int, error) {
	return s.save(ctx, "kit", k.ID, base, len(k.Content) == 0, `kits WHERE workspace = ? AND id = ?`, []any{s.id, k.ID},
		`INSERT INTO kits (title, about, base, problems, revision, removed, updated, workspace, id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
		`UPDATE kits SET title = ?, about = ?, base = ?, problems = ?, revision = ?, removed = ?, updated = ? WHERE workspace = ? AND id = ?`, []any{k.Title, k.About, k.Base, k.Problems},
		`INSERT INTO kit_revisions (workspace, id, revision, body, updated) VALUES (?, ?, ?, ?, ?)`, string(k.Content))
}

func conflict(id string, there, base int) error {
	m := fmt.Sprintf("%s is at revision %d, and this change was made from %d. Read it again and make the change there", id, there, base)
	if there == 0 {
		m = fmt.Sprintf("%s does not exist, so it has no revision %d. Leave the base out to make it", id, base)
	} else if base == 0 {
		m = fmt.Sprintf("%s exists already, at revision %d. To change it, say so with base %d", id, there, there)
	}
	return &api.Error{Status: 409, Code: "conflict", Message: m, Revision: there}
}
