# Agents first

**Status, 26 December 2026.** Built: steps 1 to 5 of the order of work below. The rest is a plan. [The decisions](decisions/README.md) say why.

Most scenes will be written by an agent, with a person saying what they want and judging the result. So the first user of every command, message and format is an agent. People get the same things through the catalogue, the player and the command line.

## The shape

```
 a person or an agent in a terminal ── nabu (CLI) ──┐
 Claude, an editor, any MCP client ─── nabu mcp ────┼── the API ── the engine, in Chrome
 a script, or an application's server ─── HTTP ─────┘       └──── projects, in a database
```

**The API is the only way in.** The CLI and MCP turn their input into an API request and show the answer. They hold no rules of their own, so what one can do, all can do, and tests need to cover it once.

**The command is light and the server is separate.** `nabu` asks the server in `NABU_URL`, or starts the one on this computer. See [0003](decisions/0003-light-command.md). The server runs the engine in headless Chrome: see [0004](decisions/0004-engine-in-chrome.md).

**The server only makes.** Showing the result needs files and the player, never the server: see [0005](decisions/0005-making-and-viewing.md).

## What an agent needs

1. **Scenes are data.** The stored format becomes JSON with a published schema. All our scenes already survive the trip to JSON and back with the same drawing, at 1 to 4 KB each. Sums are text that the engine reads, so a scene can never run code. TypeScript scenes can still be imported.
2. **It can find out what there is.** One call returns a style's parts, arrows, colours and layouts, each with a line on when to use it, and one good example. An agent should not have to read this repository.
3. **Problems it can act on.** A problem is data, and keeps its sentence. The answer also has a fix:

   ```json
   {
     "ok": false,
     "problems": [{
       "code": "overlap", "path": "/edges/1", "message": "the label \"up the roots\" covers soil",
       "where": { "layout": "tall", "steps": [2, 3] }, "fixed": true
     }],
     "fix": [{ "op": "add", "path": "/tall/change", "value": { "soil->tree": { "nudge": [24, 0] } } }],
     "left": 0
   }
   ```

   The fix is one JSON Patch for all it can clear, and it has been tried: what is marked `fixed` goes, and nothing new comes. It only moves labels and names. The first version had a fix for each problem, and a trial showed that they undid each other.
4. **It can see.** A picture comes back in the answer, small by default, for one step or all of them on one sheet. So does an outline in words: what is on screen at each step and what changed.
5. **Small edits.** A change is a JSON Patch, so moving one label doesn't mean sending the scene again. Each version has a revision, and an edit to an old one is refused, so two agents can't overwrite each other.
6. **Saving is never blocked by looks.** A scene that breaks the schema is refused. One with overlaps is saved and comes back with its problems. Only publishing asks for none. The answer also names what Nabu placed, and the decks that no longer fit the scene.
7. **Short answers.** Lists give names, not contents. Drawings come as links unless asked for.
8. **The same request gives the same result.** That is already true of every drawing.

## The API

HTTP and JSON, described by an OpenAPI file that the server checks itself against.

| Request | Does |
|---|---|
| `GET /v1/styles`, `GET /v1/styles/{style}` | What there is to draw with |
| `GET /v1/styles/{style}/schemas/{kind}` | The formats of a scene, a board, a deck and a kit, and of the kinds of extensions |
| `GET /v1/extensions` | What was added to this server |
| `GET /v1/kits`, `GET, PUT, DELETE /v1/kits/{kit}` | Parts and colours as data, with every version |
| `GET /v1/projects`, `GET, PUT, DELETE /v1/projects/{project}` | List, make, change or remove one |
| `GET, PUT, DELETE /v1/projects/{project}/documents/{id}` | Read and change scenes, boards and decks, whole or with a patch |
| `POST /v1/describe` | What there is to draw with, also with kits that are not saved |
| `POST /v1/check` | Checks a scene, saved or not |
| `POST /v1/render` | One picture or outline, saved or not |
| `POST /v1/projects/{project}/exports`, `POST /v1/exports` | Materials, slides and video, of a project or of what is sent |
| `GET, DELETE /v1/exports/{export}` | How they are going, and the files, for an hour |
| `GET /v1/workspaces`, `DELETE /v1/workspaces/{workspace}` | The closed rooms there are, and the end of one |
| `GET /projects/{p}/` | The catalogue and the slides, for people |

A request can be complete, with its kits in `kits` and the documents it uses in `uses`, and then nothing has to be saved. What is saved is in a workspace: `/workspaces/{id}` before the address is that room, for the API and for MCP. See [0015](decisions/0015-engine-and-workspaces.md) and [0009](decisions/0009-keeping.md).

## The command line

`nabu help` lists what is there.

- Plain text for people, `-json` for the exact API answer.
- Results go to standard output, and what went wrong to standard error.
- Exit codes: 0 fine, 1 the scene has problems, 2 a wrong command, 3 something failed.
- It never waits for an answer from the keyboard.

A short skill file will ship with it, to teach an agent the loop: look at the style, write, check, look, fix.

## MCP

`nabu mcp` speaks over standard input and output, for local clients. `nabu serve` offers the same at `/mcp`. Both use the official Go SDK.

Few tools, because an agent pays for every description in every conversation:

| Tool | Does | |
|---|---|---|
| `describe_style` | Styles, or one of them, with an example | Built |
| `check` | Problems and a fix, without saving | Built |
| `render` | The picture itself, or the outline | Built |
| `read` | The projects, what is in one, or a document. Also the kits and the extensions | Built |
| `write` | A whole document or kit, or a patch. Answers with the problems left | Built |
| `export` | A material, slides, a video, a card, an article with its drawings, all of these from one article, or what an extension makes, and how it is going | Built |

The MCP version of July 2026 dropped sessions, which suits this: every request names its project, and the server remembers nothing between calls. Schemas and style guides are also MCP resources.

## Safety

- The service listens only on this computer, needs a token, and refuses requests from web pages of other sites. An open local port is reachable from any page in the browser.
- A project name or scene id can never lead outside its workspace, and nothing in a request can name another one.
- Styles are code. They are installed by a person, never through the API or MCP. Kits are data, so agents can write them: see [0011](decisions/0011-kits-are-data.md).
- Only whoever runs the server adds extensions, in its settings. No request can, and nothing in a workspace does: see [0015](decisions/0015-engine-and-workspaces.md).
- Text inside a scene is data. Nabu never treats it as an instruction, and escapes it in every drawing.
- Speaker notes are left out of answers unless asked for.

## How we know it is agentic

Not by having an MCP server. A fixed set of requests, such as "explain how a cache works, in four steps", is given to an agent that has only Nabu. We record how many finish with no problems, how many calls and how much text it took, and what it got stuck on. A person judges whether the picture explains anything. Each change to a tool, message or format is measured against this set.

The set is in [evals](../evals/README.md), with its results. Coordinates were the first thing agents got stuck on, so a scene can leave them out: see [0010](decisions/0010-places.md). [This runbook](runbooks/try-it-with-agents.md) says how to do it again.

## Order of work

1. **One scene through every door.** Done.
2. **Saving.** Projects, scenes and decks, patches and revisions. Done.
3. **Materials and the player.** Done.
4. **Exports.** Video and slide files. Done. The older commands stay for projects in TypeScript.
5. **The request set, and automatic placing.** Done: see [the results](../evals/README.md) and [0010](decisions/0010-places.md).
6. **Releases.** Programs to download, the player on npm, and the image and chart in a registry. The image and chart are done, and not published.


## Not now

Accounts, teams, or a model inside the server. The agent brings the model.
