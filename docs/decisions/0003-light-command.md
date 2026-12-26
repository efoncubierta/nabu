# 0003: A light command and a separate server

**Accepted**, 26 December 2026. Replaces the idea of one program that starts the API inside itself.

**Why.** Nabu will grow, and the command is what everybody installs: people, agents and build machines. It should not grow with the engine.

**Decision.** Two programs.

| | `nabu` | `nabu-server` |
|---|---|---|
| Is | The command and the MCP server | The API, the engine, the styles, exports |
| Size today | 9.2 MB | 24.4 MB |
| Needs | Nothing | Chrome, and ffmpeg for video |
| Grows with | The number of requests | Everything |

`nabu` asks the server in `NABU_URL`. Without one, it starts the `nabu-server` it finds on this computer, for the current folder. That one stops after ten minutes without work, so Chrome is warm while an agent works and gone afterwards. A team or a build machine can share one server, and then nobody else needs Chrome.

**Weighed.** One program with everything: easier to install today, and heavier with each feature. A command written in Node: needs Node and its packages. Downloading the server when it is first needed: good, and it can be added once there are releases to download.

**What follows.** A test fails if `cmd/nabu` ever depends on the engine, Chrome or the build tools. The two can be of different versions, so the API only adds things within `/v1`.
