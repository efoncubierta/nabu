# Better decks: how it is built

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** decks with changes between slides, scenes that fill the screen, photos, and four more layouts, from one file as data.

**Architecture:** `change.ts` joins two finished pictures at a moment, and knows nothing of slides. `deck.ts` turns each slide into a film, as now; new layouts get their look from `layouts.ts`, made of what every style already has. `slides.ts` only decides when a change plays.

**Tech stack:** TypeScript in the engine, Go for the command and the server, no new package.

**Spec:** [the design](../designs/better-decks.md)

## Global constraints

- A deck of today gives the same pictures, frame by frame. A style without anything new still works.
- Every picture is a pure function of its inputs; no clock and no page in `change.ts`, `deck.ts` or `layouts.ts`.
- The engine names no part, colour of a brand, or style. Colours only by token.
- Wide is 1280 by 720 and tall is 720 by 960. Both are checked.
- Every string of a document is escaped before it goes in a picture. Nothing is fetched from an address.
- The schema, `api/guides/deck.md` and `docs` change in the same commit as what they describe.
- Nothing here names a program or a person that uses Nabu.

## Review focus

1. A key pressed while a change plays: it finishes the change, and never skips a slide. (Task 1)
2. The first or last slide, and a jump from the list: no change plays, and nothing breaks. (Task 1)
3. A slider or its handle on a scene that fills the slide: the pointer moves what is under it. (Task 2)
4. `__proto__` or a name that isn't there in `pictures`: it is refused with words. (Task 4)
5. The same `id` for different parts in two scenes: they fade, and don't turn into each other. (Task 6)

## Tasks

### Task 1: a change from one slide to the next: `cut`, `fade`, `push`

**Files:** create `packages/engine/src/change.ts`, `packages/engine/test/decks.test.ts`; modify `deck.ts`, `slides.ts`, `schema/deck.json`, the guide.

**Produces:** `type Change = 'cut' | 'fade' | 'push' | 'zoom' | 'carry'`; `CHANGES: Change[]`; `between(from: string, to: string, how: Change, here: number, back?: boolean): string`, both whole pictures of the same size; `Deck.change?`, `change?` on every slide; `Slide.change?: { how: Change; time: number }`, absent for `cut` and on the first slide.

- [ ] Test `between`: at 0 it is `from` and at 1 it is `to`, to the letter, for every way; halfway in `fade` `to` has opacity 0.5; in `push` they are at −640 and 640, and at 640 and −640 going back.
- [ ] Test `show`: the deck's `change` reaches every slide but the first; that of a slide wins; none leaves `change` out; one that isn't known is a finding.
- [ ] Build both. `time` is `style.motion.change`.
- [ ] In `slides.ts`: going on with a change plays it to the first moment of the new slide, and then its first step. Any key, click or button meanwhile finishes it and does nothing else. Back plays only `push`. With less motion, or from the list, there is none.
- [ ] Test it in Chrome, with the tests of the player as example. Commit.

### Task 2: a scene that fills the slide

**Files:** modify `scene.ts`, `board.ts`, `player.ts`, `deck.ts`; create `packages/engine/src/fill.ts`.

**Produces:** `Film.extent?(tall: boolean, from: number, to: number): Place`, the room of what is drawn in those steps, without the caption; `filled(film: Film, o: { from: number; to: number; tall: boolean; title?: Block; band: boolean; … }): Film`; `fill?: boolean` and `title?: string` on `SceneSlide`.

- [ ] Test: with `fill`, what is drawn takes at least 85 % of the width or the height of its room, in a small scene and in a large one, wide and tall; it does not move from stop to stop; the words are in the band; a handle is where the pointer finds it.
- [ ] Test: letters smaller than 18 of 720 are a finding; without `fill` nothing changes.
- [ ] Build, and look at it in both styles. Commit.

### Task 3: `number`, `quote` and `cards`

**Files:** create `packages/engine/src/layouts.ts`; modify `style.ts`, `deck.ts`, both styles only if theirs looks better.

**Produces:** `NumberSlide { layout: 'number'; number: string; title: string }`, `QuoteSlide { layout: 'quote'; title: string; by: string }`, `CardsSlide { layout: 'cards'; title: string; cards: { name: string; text: string; part?: string }[] }`; the optional `Style.more?: { number?, quote?, cards? }`.

- [ ] Test: in both styles, wide and tall, the longest words that the checker lets through stay in their room; cards arrive one at a time; two to four of them; a number counts up to exactly what was written, with its sign, its decimals and its separators kept; one without a figure only appears.
- [ ] Build, look at it, commit.

### Task 4: pictures

**Files:** modify `deck.ts`, `layouts.ts`, `internal/cli`, `internal/mcpserver`, `apps/host/src/host.ts`; create `packages/engine/src/picture.ts`, `internal/pictures`.

**Produces:** `Deck.pictures?: Record<string, Picture>`; `Picture { data?: string; file?: string; w: number; h: number; alt: string; by?: string; own?: boolean }`; `layout: 'picture'` with `frame: 'window' | 'phone' | 'none'`; `picture?` on slides with words.

- [ ] Test in the engine: only JPEG, PNG and WebP as `data:`; `alt`, and `by` or `own`, are needed; an unknown name is refused; words over a white and over a black picture pass 4.5 to 1.
- [ ] Test in Go: a file in the folder of the deck is written out in it; `..`, an absolute path, a link that leads out, an address, an SVG and a file over the limit are refused, and it says which.
- [ ] Build, look at it, commit.

### Task 5: marks on a picture

**Produces:** `marks?: { at: [x, y, w, h]; say: string }[]` on `picture`, parts of one; one stop for each, after one for the whole picture.

- [ ] Test: stops and notes are counted; a mark outside is refused; its words are beside it and never over it, wide and tall.
- [ ] Build, look at it, commit.

### Task 6: `carry` and `zoom`

**Files:** modify `change.ts`, `scene.ts`, `deck.ts`, `player.ts`.

**Produces:** `Film.pieces?(seconds: number, tall: boolean): Piece[]`, with `Piece { id: string; like: string; place: Place; art: string }`, in the order they are drawn, and all of the picture in them.

- [ ] Test: a part in both scenes goes in a straight line from its place to the other, at one size and then another; the same `id` with another drawing fades; a title with the same words moves; nothing in common is a `fade`, to the letter; at 0 and 1 as in Task 1.
- [ ] Build, look at it as a film, commit.

### Task 7: a deck of fifteen slides, looked at

- [ ] An example deck in `projects/how-it-works` with everything in it, and the guide for agents.
- [ ] Look at every stop in both styles, wide and tall, light and dark, and on paper. Put right what is ugly.
- [ ] `docs/decisions/0027-better-decks.md`, `docs/status.md`, `README.md`, the catalogue.
- [ ] The whole suite, the Go tests, and a fresh reviewer of the branch.
