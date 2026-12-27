# 0009: Projects are kept in SQLite, or in PostgreSQL if there is one

**Accepted**, 26 December 2026. Since [0015](0015-engine-and-workspaces.md), what is kept is in a workspace, keeping can be turned off, and exports last an hour. Since [0017](0017-finished-files.md), exports can be in a bucket, and several servers can share them.

**Why.** Agents should be able to save, change a little at a time, and go back. It has to work without setting anything up.

**Decision.**

- Without configuration, a SQLite file in the data folder: `NABU_DATA`, or one for each user. With `NABU_DATABASE=postgres://…`, PostgreSQL. The same tables and the same tests for both.
- A project has a style and documents: scenes, boards and decks, each with a name such as `water/the-water-cycle`.
- Every save is a new revision and none is lost. A change says which revision it was made from. If somebody was faster it is refused, so two agents can't overwrite each other.
- What can't be drawn is not saved. What only looks wrong is saved, with its problems. Making files from it is refused until they are gone, unless somebody insists.
- Exports are files in the data folder, for a week. They can always be made again.

**Weighed.** *Files in a folder*: good with git and bad for two at once, revisions and a shared server. *Only PostgreSQL*: too much for one person. *Exports in the database*: too big.

**What follows.**

- The tables change with numbered steps that run when the server starts. A released one is never edited.
- One server at a time makes exports, so the chart runs one. More would need a shared place for files.
- Going from SQLite to PostgreSQL is `nabu-server -copy`, with every version and date: see [the runbook](../runbooks/run-a-server.md#go-from-sqlite-to-postgresql).
- SQLite must be on a real disk, not on a network folder.
- Work kept in git, as JSON or TypeScript, works with the older command. JSON files are what the server takes, so nothing has to be converted. `nabu json` writes them from TypeScript; there is no way back into TypeScript.
