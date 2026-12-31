# AGENTS.md

For every agent that works here. `CLAUDE.md` only points to this file.

Nabu makes diagrams, animations, slides and video from one description: one engine, any number of visual styles. See `README.md` for commands and layout, and `docs/architecture.md` for why it is built this way. It is meant to become open source, so nothing about any one user goes in it.

**Read first**

- `docs/status.md`: where things stand and what comes next. Bring it up to date when that changes.
- `docs/decisions`: why things are as they are. Don't undo one without writing the next.
- `docs/runbooks`: how to do what comes back. Fix them when they are wrong.
- `docs/agents.md`: the plan, and what is built of it.

**Working here**

- Do as much as you can alone. Ask the owner about important changes of design or architecture, and about migrations. Decide the rest, and write down what is expensive to change.
- **Only with a clear yes from the owner:** making the repository public, publishing packages, images or charts, choosing a licence, and anything that costs money or cannot be undone.
- Nabu draws. What a drawing is for, such as teaching, belongs to the program that uses it: see `docs/decisions/0012-what-others-use.md`.
- Never keep data about whoever looks at a material, or put a model in the server.
- More than one agent may work here at once. If somebody else is in this checkout, take a worktree and a branch of your own: `git worktree add ../nabu-<topic> -b <topic>`. See `docs/runbooks/work-on-nabu.md`.
- Commit when the tests pass, and push.

**The parts**

| Folder | What |
|---|---|
| `packages/engine` | The engine, in TypeScript. `schema/` is generated |
| `packs`, `projects` | The two styles, Clean and Sketchbook, and scenes drawn with them |
| `examples` | What Nabu is shown with. Each folder is a project of its own, with its kits, and `nabu` works in it |
| `kits` | The kits that come with Nabu: Everyday, Software, Business, Home energy and Euros. Parts and colours as data, in every language, for any style |
| `figures` | Sets of figures, which know their values and draw and describe themselves. `maths` and `science` come with Nabu. Code, and each project asks for its sets |
| `extensions/example` | An extension to copy: a rule, a kind of document and two exports. The tests run it |
| `design` | Guidelines for kits and styles, for people and agents. Its pictures are made from the kit |
| `api` | The contract: types, client, OpenAPI, and the guides that agents get |
| `cmd`, `internal` | The Go programs: `nabu` (light), `nabu-server`, `nabu-export` (old exporter) |
| `packages/player` | The SDK: shows materials in any web page |
| `deploy`, `Dockerfile` | The image, the Helm chart and compose |
| `apps/host` | What the server asks of the engine, inside Chrome |
| `evals` | Plain requests for agents, and what came of them |
| `apps/site`, `tools`, `bin` | `apps/site/src/catalogue.*` is the page of the server. The rest is the older catalogue of a folder, and the Node commands that the server will replace |

**The layers.** Each may only know the ones above it, and tests check that:

1. `packages/engine`: scenes, steps, timing, camera, arrow routing, checker, player. No part, brand, colour role, font or projection by name.
2. `packs/<style>`: tokens, parts, arrows, views, pieces, brand. `packages/engine/src/style.ts` is the contract.
3. `projects/<name>`: scenes, and the name of one pack.

**Rules**

- Before making a kit or a style, read `design/pages/README.md`. If a rule there changes, change `api/guides/kit.md` too, which is what agents get.
- Read the pack's `guide.md` before drawing or changing a visual in that style.
- If a new look needs a change in the engine, extend the contract in `style.ts`. Never branch on a pack or a part.
- Change a value in the pack's `tokens.json`, never in CSS or code. The motion constants must match the motion tokens; a test checks it.
- Every drawing is a pure function of its inputs, and every animation a pure function of time. No clocks, random numbers or page state inside a drawing.
- TypeScript for what runs in a browser. Go for everything else.
- What only one user of Nabu needs is an extension, not a change here: see `docs/runbooks/make-an-extension.md`. The core never names one, and what its code gets and gives only changes with `extend.Format`. It runs in `chrome.Closed`, and nothing may open that page to a network.
- The engine keeps nothing and never looks anything up: what it needs comes in the request. What is saved is reached only through `saved` in `internal/server/workspaces.go`, so that no workspace can see another.
- A browser never gets the token. The catalogue has a key of its own, and only asks what is in `readable`, in `internal/server/catalogue.go`: nothing that changes or makes anything goes there.
- Other programs use Nabu from repositories of their own, which this one never names. A change that they would notice, in `public.ts`, the API, the guides, a kit, a style or a format, goes with its documents in the same commit: `README.md`, `api/guides` and `docs`. Say in the commit what they have to do, and tell the owner, so that it is carried to them.
- Everything Nabu can do is a request to the API. `internal/cli` and `internal/mcpserver` hold no rules.
- A document that was saved has to keep opening. A change that old ones don't fit needs an entry in `UPGRADES`, in `packages/engine/src/version.ts`: see `docs/runbooks/change-the-format.md`.
- A material that was made has to keep working. If its files change, change `Format` and what the player reads, together.
- `cmd/nabu` stays light: never import the engine, Chrome, esbuild or the root package there.
- `packages/engine/src/public.ts` is what other programs may use. Nothing leaves it, or changes its meaning, without a decision.
- Test what would hurt if it broke, and nothing else: see `docs/decisions/0007-tests.md`.
- A new diagram is a file in a project's `scenes/`, not new drawing code. A new part goes in a kit, as data. In a pack it needs its drawing, its size, its line in the parts list, its name in `types.ts` and in `words.json`.
- `tools/modules.ts` joins the modules for the page. It only understands named imports, by relative path or from `nabu/`, and `export` in front of a declaration.
- Give every step a `name`. What a viewer does reaches a drawing only through `viewer`, and a frame without it stays a plain picture. The player reports events and stores nothing.
- A figure goes in a set, in `figures/<set>`, and never in the engine: see `docs/runbooks/make-a-figure.md`.
- Maths is a board, not drawing code: named values, and sums that use them. If the data is invented, the picture says so. Results are computed on the board, never typed in.
- Slides are a deck of data that plays scenes. Notes go out inside the deck's file, so nothing private goes in them.
- A renamed diagram must not tell the old names, not even to a screen reader.
- Never silence `checkScene`. Move the label or the part.
- `bin/nabu.js` works on the folder it is run from. Use `root` in `tools/lib.ts` for Nabu's own files and `workspace` for the user's.
- Every scene can be filmed and exported as it is. In `apps/site/src/stage.js`, never add waits or clocks: the exporter calls `seek` for each frame, in any order.
- Run `npm test`, `npm run types` and `npm run test:go` before committing, at the same time, then look at the piece in the catalogue in both themes and at phone width.
- British spelling.
- Nothing here may name a style, project or user that lives in another repository.
- Never put private material here, such as anything from work. It lives in a repository of its own.
