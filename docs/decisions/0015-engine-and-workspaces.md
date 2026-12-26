# 0015: An engine that keeps nothing, and workspaces on top

**Accepted**, 26 December 2026, by the owner. Steps 1 and 2 are built. It changes [0009](0009-keeping.md), which stays for the workspaces only, and will replace the services of [0014](0014-extensions.md) if the trial in step 3 works.

**Why.** Two kinds of people use Nabu, and they need opposite things.

- **Somebody who wants materials** starts it and expects to find something: kits, examples, and their own work still there tomorrow.
- **A program that builds on Nabu** has many customers, whose work must never mix. It has accounts of its own, and may or may not want to keep drawings and versions itself.

**Decision.** One program and one API, with two layers.

| | Engine | Workspaces |
|---|---|---|
| Does | Checks, finds places, draws, makes files | Keep projects, scenes and kits, with their versions |
| Keeps | Finished files, for an hour | Everything, in SQLite or PostgreSQL |
| Is there | Always | Unless they are turned off |

- **A request to the engine can be complete**: the scene, the documents it uses, the kits as data, and the options. Or it names something in a workspace.
- **The workspaces only turn names into a complete request**, and ask the engine like anybody else. A test holds that the engine doesn't know them.
- **A workspace is a closed room.** Its projects and kits are not seen from another. Kits and styles that are installed are seen from all of them.
- **Whoever asks chooses its id**, and it is part of the address: `/workspaces/{workspace}` goes before the rest of it, for the API and for MCP. An agent that was given one address can't name another workspace by mistake. Removing a workspace removes everything in it.
- **One person never sees any of this**: without a name, it is the workspace `default`.
- **The catalogue is a page of the same server**, to look at styles, kits, their parts and the examples. It only reads, through the same API, and it can be turned off.

**How people make it theirs**, from the easiest:

| | What | Who | How it arrives |
|---|---|---|---|
| 1 | **Kit**: parts, colours and, new, backgrounds | Anybody, or an agent | In a request, or saved in a workspace. It is data |
| 2 | **Style**: how everything looks | A designer who writes code | Installed by whoever runs the server |
| 3 | **Extension**: kinds of document, checks, files | A developer | The same |
| 4 | **A program of their own** | A developer | Uses the API or the JavaScript library |

**Extensions run inside Nabu**, as JavaScript in a closed page of the browser that already draws: no network, no disk. Each one has a page of its own, with a limit of time. What needs the outside is done by the program that asks.

- A file lists them: address, version and checksum. `nabu-server` fetches them when an image is built, never when it starts. A folder on disk works too.
- They can add kinds, checks, files, kits and styles, and take the place of a kit, a style or a kind of files. They are not told about what happens, and have no say in who may do what: the program around Nabu knows that better.

**No users, and no permissions for them.** Nabu knows workspaces and not who is behind them.

- **The server's token opens every workspace.** It is for the program around Nabu, and never for a browser. That program knows who is asking, and which workspace is theirs.
- **An id is not a secret.** Knowing one opens nothing.
- **A key for one workspace** comes when somebody has to talk to Nabu without that program in between, such as a customer's own agent.

**In steps.** Each one is useful alone, and nothing is taken away before its replacement works.

1. Complete requests: kits and documents inside them, also for making files. Built.
2. Workspaces, as a layer of its own that can be turned off. What is saved today moves to `default`. Built.
3. A trial: the example and one real extension, inside the page. If it works, the services of 0014 go. If not, they stay, and this says why.
4. For newcomers: a page that shows the kits, their parts and the examples, and backgrounds as data.
5. A version of the format in every document, and a way to bring old ones up to date, before the first release.

**Weighed.** *Users and roles in Nabu*: every product has its own already, and the two would have to agree. *A server for each customer*: the hardest wall, and a browser running for each. *Only the engine*: the least to look after, but somebody who tries it finds an empty box, and agents lose versions and small changes. *Always with a database*: a program that keeps its own work would have two copies. *Two programs*: cleaner on paper, and one more thing to install for the people who know it least.

**What follows.**

- About a thousand lines stay to be looked after for the workspaces. They exist and are tested, without the walls between them.
- Several servers can run side by side only when finished files are in a place they share. Until then, whoever asked for files goes back to the same one.
- An extension can only be JavaScript, or something that turns into it. Python, a database or a model stay outside.
- Requests are larger, because they carry everything. The same request gives the same result, so results can be reused.
- A program that uses workspaces has two places to back up and to clean: its own database, and Nabu's.
- The folder that a server works on, with styles and kits for everybody, is `-folder` now, and `/custom` in the image.
- An extension of 0014 is not told which workspace something is in. One that remembers things could mix them up, so it should not, until the trial in step 3 settles what extensions are.
