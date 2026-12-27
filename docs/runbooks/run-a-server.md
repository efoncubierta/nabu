# Run a server

For one person on one computer nothing is needed: `nabu` starts `nabu-server` by itself. This is for a server that stays, or for not installing Chrome and ffmpeg.

The image is not published yet. Build it once with `npm run image`; it is called `nabu-server:dev`.

## Docker

```bash
docker run -d --name nabu -p 127.0.0.1:4322:4322 -v nabu:/data nabu-server:dev
export NABU_URL=http://localhost:4322
export NABU_TOKEN=$(docker exec nabu cat /data/token)
nabu styles
```

Or choose the token yourself with `-e NABU_TOKEN=…`. For styles of your own, add `-v "$PWD/packs:/custom/packs:ro"`.

With PostgreSQL: set `NABU_TOKEN` and `POSTGRES_PASSWORD`, then `docker compose -f deploy/compose.yaml up -d`.

## Kubernetes

Push the image where your cluster can get it.

```bash
helm install nabu deploy/helm/nabu --set image.repository=registry.example.com/nabu-server --set image.tag=dev
```

It prints how to connect. `values.yaml` explains every option: ingress, database, volume, styles. The token and the volume survive an upgrade, and the volume survives an uninstall.

## Settings

| Variable | |
|---|---|
| `NABU_TOKEN` | Who has it can do everything. Without it, one is made in the data folder |
| `NABU_DATA` | Folder for what is saved. `/data` in the image |
| `NABU_DATABASE` | `postgres://user:password@host:5432/nabu`. Without it, SQLite in the data folder |
| `NABU_FILES` | Where [finished files](finished-files.md) go: a folder, or a bucket of S3, Google or Azure. Without it, the data folder |
| `NABU_WORKSPACES` | `off` keeps no projects or kits, and needs no database. Every request has to be complete |
| `NABU_CATALOGUE` | `off` takes away the page to look at what is in the server |
| `NABU_CONFIG` | File with the [extensions](make-an-extension.md). Without it there are none |
| `NABU_CHROME_SANDBOX` | `off` in the image: see [decision 0008](../decisions/0008-container.md) |

Extensions in a container go in an image of your own, with the file that lists them. What comes from an address is fetched here, and checked against its checksum:

```dockerfile
FROM nabu
COPY --chown=nabu:nabu extensions /extensions
ENV NABU_CONFIG=/extensions/nabu.json
RUN nabu-server -fetch
```

A folder that is mounted works too: in the chart, that is `extraVolumes`, `extraVolumeMounts` and `extraEnv`. A mistake in the file stops the server at the start, and the log says which.

The server speaks HTTP. If anybody reaches it over a network, put something with TLS in front. `/healthz` answers without a token.

## For a program around Nabu

The program knows its users, and Nabu doesn't. The token opens everything, so it stays in the program and never goes to a browser. There are two ways, and one program can use both.

**Send everything.** `POST /v1/check`, `/v1/render` and `/v1/exports` take the kits and the documents in the request, and nothing is saved:

```bash
curl -s "$NABU_URL/v1/check" -H "Authorization: Bearer $NABU_TOKEN" -d '{"style": "clean,garden", "scene": {…}, "kits": [{"id": "garden", …}]}'
```

**Give each customer a workspace.** Choose an id, such as a UUID that you keep beside the account, and put it before the address. Nothing has to be made first:

```bash
curl -s "$NABU_URL/workspaces/0b2f7c1e-8f43-4c55-9d5e-6d2f0c1a7b11/v1/projects" -H "Authorization: Bearer $NABU_TOKEN"
```

- MCP is at `/workspaces/<id>/mcp`. The command takes `NABU_WORKSPACE=<id>`.
- `GET /v1/workspaces` lists them, and `DELETE /v1/workspaces/<id>` removes one with everything in it, for good. Neither works from inside one.
- Files are kept for an hour, so take them when they are done.

## Look at what is in it

```bash
nabu catalogue
```

It opens a page with every workspace, and in each one its projects, kits and styles. It only reads. With `NABU_URL` and `NABU_TOKEN` it opens the one of another server.

- **It is for whoever runs the server**: who opens it sees the work of every customer. The address that the command prints works for five minutes, so don't pass it on. The browser stays in for twelve hours, or until the token changes.
- Over a network it needs TLS in front, like everything else.
- `NABU_CATALOGUE=off`, or `-catalogue=false`, takes it away.

## Back up

SQLite: `sqlite3 nabu.db ".backup copy.db"`, or stop the server and copy the data folder. Copying only `nabu.db` while it runs can miss the last changes. PostgreSQL: `pg_dump`. Exports don't need it.

## Go from SQLite to PostgreSQL

Stop the server, so that nothing is saved in between, and give it an empty database:

```bash
NABU_DATABASE=postgres://… nabu-server -copy ~/nabu-data
```

It copies every workspace, with its versions and their dates, compares both sides, and ends. If anything goes wrong, nothing is copied. The folder is only read, so it stays as a copy of that day. Doing it again changes nothing, and a database with other work in it is refused.

**It worked if** `nabu projects` answers and what you saved is still there after a restart.
