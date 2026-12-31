# Change the name

What has the name "nabu" in it, and what another one would change. Before the first release it costs a morning. After it, whatever is marked breaks the work of others.

| Where | How much | After a release |
|---|---|---|
| The commands `nabu` and `nabu-server` | `cmd`, the help, every document | Breaks |
| `"nabu": 1` in every document, which says the version of the format | the engine, every scene, deck and kit | Breaks. It could stay whatever the name is |
| The variables `NABU_…`, 14 of them | `internal`, the image, the chart | Breaks |
| The elements `<nabu-scene>` and `<nabu-slides>`, and `data-nabu-files` | the player, the page of an article | Breaks pages that exist |
| The address of the Go module, and `nabu/engine/…` in imports | 52 and 29 files | Breaks programs that import it |
| `nabu-player` on npm, the image and the chart | their files | Each can have a name of its own |
| The folders where it keeps its data | `internal/local` | Has to be moved for people |
| The tools of MCP | the server calls itself `nabu`, and so do people's settings | Breaks settings |
| Words and pictures | the documents, the design system, the address of the repository | Only takes work |

**The way with least work** is to keep `nabu` as the word one types and to publish under a longer name where the short one is taken. `nabu` is taken on npm and on PyPI. Nothing of 0.1 is published there, so that need not be decided now.

**It worked if** `git grep -i nabu` finds only what was left on purpose, and `npm test` and `npm run test:go` pass.
