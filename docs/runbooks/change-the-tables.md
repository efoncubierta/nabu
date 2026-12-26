# Change the tables

1. Add an entry at the end of `migrations` in `internal/store/store.go`. Never edit one that was released. It has to be SQL that both databases read.
2. `go test ./internal/store` tries SQLite. For PostgreSQL:

   ```bash
   docker run -d --rm --name nabu-pg -e POSTGRES_PASSWORD=test -p 127.0.0.1:55433:5432 postgres:18-alpine
   NABU_TEST_DATABASE='postgres://postgres:test@127.0.0.1:55433/postgres?sslmode=disable' go test -count=1 ./internal/store
   docker stop nabu-pg
   ```

**It worked if** both pass, and a server with an old data folder starts and has everything.
