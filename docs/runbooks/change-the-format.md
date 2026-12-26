# Change the format of a scene

**When:** a scene, board or deck needs a new field, or one changes.

1. Change the type in `packages/engine/src/scene.ts`, `board.ts` or `deck.ts`. Its comment becomes the description that agents read, so say what it does and its default.
2. `npm run schemas`.
3. Draw it, and add what can go wrong to `validate` or `findings` in the same file. Every finding has a code from `problems.ts`.
4. If agents need to know about it, add a line to `api/guides`.
5. Old scenes must still work. A new field is optional, and then you are done.

**If old documents don't fit any more**, because something has another name, another meaning or is gone:

1. Think again: can both ways be read? That is cheaper than a new version for everybody.
2. Add an entry to `UPGRADES` in `packages/engine/src/version.ts`, with a function for each kind that changes. It gives a new document, and leaves the old one as it was. It can't ask for anything, such as the style. `FORMAT` counts the entries by itself.
3. Never change an entry that was released.
4. Test it with a real old document, in `packages/engine/test/version.test.ts`.
5. Run `npm run schemas`. Bring the files that come with Nabu up to date with `nabu check -fix`, and change the number in `api/guides`.
6. If `kindOf` in Go (`internal/extend`) or what a deck uses changes, change them there too.
7. If the code of extensions reads what changed, `extend.Format` goes up as well: they get documents in the newest format.
8. Tell it where the release is described: an older Nabu refuses the new format.

**It worked if** the tests pass and `nabu schema clean scene` shows the field.
