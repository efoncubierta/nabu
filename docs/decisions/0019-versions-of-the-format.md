# 0019: Every document says its format, and old ones are brought up to date when they are read

**Accepted**, 26 December 2026. It is the last step of [0015](0015-engine-and-workspaces.md).

**Why.** People keep scenes, boards, decks and kits for years: in Nabu, in files and in the databases of other programs. So far every change only added something. One day one will not, and by then every document has to say what it was written for.

**Decision.**

- **`"nabu": 1` at the top** of a scene, a board, a deck and a kit. There is one number for the four, and it only goes up when old documents would not fit. A new field that is optional changes nothing.
- **Without a number it is format 1**, always. Nabu writes the number in whatever it saves.
- **An old document is brought up to date when it is read**, one version after the other. What is stored stays as it was, also its old revisions. It has the new format from the next time that somebody saves it.
- **The changes are written once**, in `packages/engine/src/version.ts`. The server runs them in the browser it already has, and only for old documents. The library has them too, as `current`, for programs that keep documents themselves.
- **There is one place to read from the database**, and one for what is sent. Nothing after them knows that there was another format.
- **A document of a newer Nabu is refused**, with a message that says so.
- **For a file**, `nabu check -fix` writes it in the newest format.

**Weighed.** *Changing everything in the database when a new version starts*: quick to read later, but it can't be undone, a mistake reaches all the work at once, and two versions of the server can't share a database. *Reading every format for ever*: each part of the engine would know all of them. *The number that is missing means the newest*: kinder to an agent that forgets it, and every old file without one breaks. *The changes in Go too*: no browser for them, and two copies that have to say the same.

**What follows.**

- Every change that breaks something costs a function that stays for ever. That is a good reason to have few: see [the runbook](../runbooks/change-the-format.md).
- After format 2, an agent that leaves the number out is read as format 1. The guides and the examples have it, for that reason.
- What is kept about a document in a list, such as its title and its kind, is from when it was saved.
- An older Nabu can't open what a newer one saved. Going back to it needs a copy of the database from before.
- A document of an extension has no such number. Its extension looks after its own format.
- A material has a version of its own, since [0005](0005-making-and-viewing.md), and carries its player, so it isn't touched.
