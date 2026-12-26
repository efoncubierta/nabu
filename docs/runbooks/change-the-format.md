# Change the format of a scene

**When:** a scene, board or deck needs a new field, or one changes.

1. Change the type in `packages/engine/src/scene.ts`, `board.ts` or `deck.ts`. Its comment becomes the description that agents read, so say what it does and its default.
2. `npm run schemas`.
3. Draw it, and add what can go wrong to `validate` or `findings` in the same file. Every finding has a code from `problems.ts`.
4. If agents need to know about it, add a line to `api/guides`.
5. Old scenes must still work. A new field is optional.

**It worked if** the tests pass and `nabu schema sketchbook scene` shows the field.
