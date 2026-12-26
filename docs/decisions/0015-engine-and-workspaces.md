# 0015: An engine that keeps nothing, and workspaces on top

**Accepted**, 26 December 2026, by the owner. All its steps are built. It changes [0009](0009-keeping.md), which stays for the workspaces only, and replaces the services and the hooks of [0014](0014-extensions.md).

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

**Extensions run inside Nabu**, as JavaScript in a closed page of the browser that already draws: no network, no disk. Each one has a page of its own for each workspace, with a limit of time. What needs the outside is done by the program that asks.

- A file lists them: address, version and checksum. `nabu-server` fetches them when an image is built, never when it starts. A folder on disk works too.
- They can add kinds, checks, files, kits and styles, and take the place of a kit, a style or a kind of files. They are not told about what happens, and have no say in who may do what: the program around Nabu knows that better.

**No users, and no permissions for them.** Nabu knows workspaces and not who is behind them.

- **The server's token opens every workspace.** It is for the program around Nabu, and never for a browser. That program knows who is asking, and which workspace is theirs.
- **An id is not a secret.** Knowing one opens nothing.
- **A key for one workspace** comes when somebody has to talk to Nabu without that program in between, such as a customer's own agent.

**In steps.** Each one is useful alone, and nothing is taken away before its replacement works.

1. Complete requests: kits and documents inside them, also for making files. Built.
2. Workspaces, as a layer of its own that can be turned off. What is saved today moves to `default`. Built.
3. A trial: the example and one real extension, inside the page. It worked, and the services of 0014 are gone: see below.
4. For newcomers: a page that shows the kits, their parts and the examples, and backgrounds as data. Built: see below, and [0016](0016-backgrounds.md).
5. A version of the format in every document, and a way to bring old ones up to date, before the first release. Built: see [0019](0019-versions-of-the-format.md).

**The trial.** The example, and an extension of another program with two kinds of document, a rule, two exports and about 1,000 lines of its own.

- **Everything came out the same** as from its service, file by file, for two whole pieces of work.
- **It takes as long**: a check about 15 ms, and an export up to 0.2 s more, because it gets a new page. Files of 100 MB in 2 s.
- **There is less of it.** No program to start, no port and no secret. The engine that an extension draws with is the one of the server, so the two can't differ any more.
- **It can't get out.** A test tries a request, a script, a worker, a socket, a call between browsers, a frame, a form, a window and going to another address. There are two walls, because the policy of a page doesn't stop it from leaving: the policy, and a proxy that is not there.
- **It found two faults of ours.** A page that opened in front changed the edges in the drawings of the others by a hair. And a message of more than 100 MB stopped the whole server. Both have a test.

**The catalogue** is for whoever runs the server, and it goes through every workspace: their projects, their documents and their kits, besides what comes with Nabu.

- **A browser never gets the token.** `nabu catalogue` makes an address with a key that comes from the token and works for five minutes. The browser goes on with a cookie, for twelve hours.
- **The key opens the catalogue and nothing else**, and the catalogue has a short list of what it may read. It can't change anything or make files. Other pages, also those on other ports of the same computer, are refused.
- **It keeps nothing.** What it shows is a material that is made while somebody looks, without the notes of a deck.
- It isn't for the customers of a program around Nabu: whoever opens it sees them all.

**What was given up**: changing or refusing a document before it is saved, and being told afterwards. The program that asks Nabu does that itself, before and after it asks.

**Weighed.** *Users and roles in Nabu*: every product has its own already, and the two would have to agree. *A server for each customer*: the hardest wall, and a browser running for each. *Only the engine*: the least to look after, but somebody who tries it finds an empty box, and agents lose versions and small changes. *Always with a database*: a program that keeps its own work would have two copies. *Two programs*: cleaner on paper, and one more thing to install for the people who know it least.

**What follows.**

- About a thousand lines stay to be looked after for the workspaces. They exist and are tested, without the walls between them.
- Several servers can run side by side only when finished files are in a place they share. Until then, whoever asked for files goes back to the same one.
- An extension can only be JavaScript, or something that turns into it. Python, a database or a model stay outside.
- Requests are larger, because they carry everything. The same request gives the same result, so results can be reused.
- A program that uses workspaces has two places to back up and to clean: its own database, and Nabu's.
- The folder that a server works on, with styles and kits for everybody, is `-folder` now, and `/custom` in the image.
- An extension is code that somebody chose, not code from anybody. In the image Chromium has no sandbox of its own, so the container is the last wall: see [0008](0008-container.md). If people could ever send extensions to a shared server, this has to be looked at again.
- Names of computers that a page only looks up, without asking anything, were not tried.
