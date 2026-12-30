# Better decks

**30 December 2026.** Approved by the owner. `status.md` says what is built.

**Why.** A deck of Nabu is right and plain. One slide replaces another at once. A scene sits in the middle of an empty slide. There are seven layouts, and none for a photo, a screenshot or a big number. The point is a deck that somebody is glad to show, which an agent can still write in one file.

**It works if** a talk of fifteen slides, written by an agent from an article, needs no change to its look before it is shown; and the same file still makes the tall version, the printed one and, later, the video.

**It fails if** slides have to be placed by hand, or if what moves takes the eye away from what is said.

## What an author writes

```json
{ "nabu": 1, "id": "why-caches-lie", "title": "Why caches lie", "change": "carry",
  "pictures": { "graph": { "file": "graph.png", "alt": "Requests for each second, with a drop at noon", "own": true } },
  "slides": [
    { "layout": "title", "title": "Why caches lie", "picture": "graph" },
    { "scene": "cache/miss", "fill": true, "notes": ["Nobody has it yet.", "So we ask the slow one."] },
    { "scene": "cache/hit", "fill": true },
    { "layout": "number", "number": "97 %", "title": "never reach the database" },
    { "layout": "picture", "title": "Then came noon", "picture": "graph", "frame": "window",
      "marks": [{ "at": [0.52, 0.3, 0.12, 0.4], "say": "All of it expired at once." }] },
    { "layout": "quote", "title": "There are only two hard things.", "by": "An old joke" }
  ] }
```

## 1. A change from one slide to the next

`change` on the deck, and on a slide that wants another:

| | What happens | For |
|---|---|---|
| `cut` | Nothing, as today | |
| `fade` | One goes as the other comes | Most slides |
| `push` | The new one pushes the old one away, and back when going back | A sequence |
| `zoom` | It goes into the part that both have, or into the middle | From the whole to a detail |
| `carry` | **What both slides have moves to its new place and size.** The rest fades | Scenes that build on each other |

- **`carry` is what makes a deck look alive**, and Nabu can do it because it knows what is in a picture. A part is the same if it has the same `id` and drawing in both scenes, or if it is the title with the same words. Nothing has to be marked by hand. If nothing is the same, it is a `fade`.
- A deck without `change` stays as it is. The guide for agents says to choose `carry`.
- It takes the time of `motion.change` of the style, some half a second, and a key pressed meanwhile finishes it. With less motion asked for, there is only `cut`. Going back plays no change but `push`.
- The frame of a change is a pure function of the two films and the time. So the video of step 2 gets it for nothing.

## 2. Scenes that fill the slide

- `"fill": true` on a slide with a scene: the camera goes as near as what is drawn **over all the steps shown** allows, so nothing jumps from stop to stop. The words of a step go to a band at the foot, large enough for a room.
- `"title"` on a slide with a scene puts it above, in the place that titles have in the style.
- The checker says so when letters in the drawing would be smaller than 18 of 720: they can't be read from the back.
- Without `fill`, as today.

## 3. Photos and screenshots

- **`pictures` on the deck**, by name, so that one can be on several slides and is kept once.
- **An author, or an agent, writes the name of a file.** The command and the MCP server read it from the folder of the deck, and nowhere else. The server makes it smaller, and writes it out inside the file, as [a photo on a board](../decisions/0024-photos.md) already is. Nothing is fetched from an address.
- `alt` is needed. So is whose it is, `by`, with its licence, or `"own": true`.
- At most 2,000 dots across, and 6,000,000 letters, some 4.5 MB, for a whole deck: a request to the server can have 8 MB. The command says which are the heaviest.
- **The layout `picture`**: alone and to the edges, or with a title. `frame` puts it in a `window`, a `phone` or `none`.
- **`marks` point at a part of it**, one at each stop, as in code: the rest gets darker, the picture comes nearer, and the words are beside it. This is how a screenshot is explained.
- `picture` on `title`, `section`, `statement` and `close` lies behind the words, with as much of the page's colour over it as the words need to be read. The engine works that out, not the author.

## 4. Four more layouts

| | |
|---|---|
| `picture` | See above |
| `number` | One large number, with what it means. It counts up as it arrives, if there is a number in it |
| `quote` | What somebody said, and who |
| `cards` | Two to four things side by side, each with a part, a name and a line. They arrive one at a time |

- **Every style has them from the first day.** The engine makes them from what a style already says: its letters, its title, its boxes. A style that wants its own look says so, as with the seven of today. So no style that exists breaks.
- Not now: a chart from a table, a film inside a slide, a time line. A scene or a board does the first and the last.

## What stays

Keys, clicks, swipes, sliders, notes, the speaker's view, the tall version, printing, and one HTML file that works without a network.

## Ways to do it

- **Grow the decks that we have (this one).** One file as data, checked, in any style, and good for the video too. We have to build the changes ourselves.
- **Send our scenes to a library for slides in HTML**, such as reveal.js. Changes and themes would come done. But a style would have to be made twice, it knows nothing of what is in our pictures, so no `carry`, and it makes no video.
- **Let slides be free HTML.** Anything would be possible, and nothing could be checked, made tall or change its style. Each talk would be made by hand again.

## In which order

Each one can be used alone, with its tests, its guide for agents and its place in the catalogue.

1. `fade`, `push` and `cut`, then scenes with `fill`.
2. `number`, `quote` and `cards`.
3. Pictures, and then `marks`.
4. `carry` and `zoom`.
5. A deck of fifteen slides made by an agent from an article, looked at in both styles, wide, tall, light, dark and on paper. What is ugly there is put right.

## What a test has to prove

- A deck of today gives the same pictures, frame by frame.
- Every new layout holds the longest words that the checker lets through, in both styles, wide and tall, light and dark.
- Words over a picture pass 4.5 to 1, with a white picture and with a black one.
- A file outside the folder, an address, an SVG and a picture that is too large are refused, and it says why.
- The frame of a change is the first slide at 0 and the second at 1, to the letter.
- With less motion asked for, nothing moves.
- A program that asks only for the old layouts of a style still works.

## Our calls, to look at while reading

- A deck without `change` stays plain, so that nothing already made changes by itself.
- Pictures live in the deck, and not in a store of the project.
- No sound and no films inside a slide in this step.
