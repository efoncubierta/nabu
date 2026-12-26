# 0012: What other programs may use

**Accepted**, 26 December 2026. Built. [0014](0014-extensions.md) opens the kinds of document.

**Why.** Nabu is about what is seen: scenes, boards, slides and video. What a picture is for belongs to the program that uses it, and 0006 says such a program has a repository of its own. But a program that wants to put its own things around a scene needs more than files, and the inside of the engine changes any day.

**Decision.**

- **Nabu draws.** It doesn't know why somebody looks, and it asks, marks and remembers nothing.
- **`packages/engine/src/public.ts` is what others may use.** It is a short list, a test holds it, and nothing leaves it or changes its meaning without a decision. The rest of the engine stays free to change.
- **Another program uses Nabu in two ways.** As a library, inside its own pages, to draw and play. As a service beside it, to check scenes, find places, keep versions and make video.
- **The library is JavaScript with types**, made by `npm run library`: the list, the styles of this repository and the kits. What is not on the list can't be imported from it.
- **On the list, because anybody who writes a page around scenes needs them:** one drawing of a style by itself, a diagram with other names on some parts, a still of it that a page can listen to, and some steps of a film as a film.
- **The library reads materials too** (`nabu/material`), so another program can put its own things beside what `nabu export` made.

**Weighed.** *Open kinds of document, so that others plug theirs into the server*: a frame for plugins before there is a second user. Another program can keep its own documents and ask Nabu for drawings. *Letting others import any file of the engine*: every tidying here would break somebody without a warning.

**What follows.**

- The library is not published. Until it is, whoever uses it keeps the file that `npm run library` writes.
- The library and the service have to come from the same commit, or a scene could be checked by one engine and drawn by another. Nothing checks that yet.
