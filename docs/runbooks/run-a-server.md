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

Or choose the token yourself with `-e NABU_TOKEN=…`. For styles of your own, add `-v "$PWD/packs:/workspace/packs:ro"`.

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
| `NABU_CONFIG` | File with the [extensions](make-an-extension.md). Without it there are none |
| `NABU_CHROME_SANDBOX` | `off` in the image: see [decision 0008](../decisions/0008-container.md) |

Extensions in a container: mount their folder and the file, for example in `/extensions`, set `NABU_CONFIG=/extensions/nabu.json`, and run the service of each one beside it. In the chart, that is `extraVolumes`, `extraVolumeMounts` and `extraEnv`. A mistake in the file stops the server at the start, and the log says which.

The server speaks HTTP. If anybody reaches it over a network, put something with TLS in front. `/healthz` answers without a token.

## Back up

SQLite: `sqlite3 nabu.db ".backup copy.db"`, or stop the server and copy the data folder. Copying only `nabu.db` while it runs can miss the last changes. PostgreSQL: `pg_dump`. Exports don't need it.

**It worked if** `nabu projects` answers and what you saved is still there after a restart.
