# Add a figure, or a set of figures

**When:** something with a value is drawn again and again, such as a clock or a number line. [What a figure is](../decisions/0026-figures.md), and [why they come in sets](../decisions/0029-sets-of-figures.md).

**Where:** `figures/<set>/`, here if anybody could use it, or in a folder of your own, which works the same.

| File | |
|---|---|
| `set.json` | `title`, `about`, and `figures`: the name of each one, and what it is for |
| `src/index.ts` | `set`, with its id and its figures, and the type `Item`, with how each one is written |
| `src/<figure>.ts` | One figure |
| `examples/<figure>.json` | A board that shows it. The tests draw it in every style and language |
| `guide.md` | How to write each figure, for people and agents |
| `schema.json` | Made from `Item`. Never write it by hand |
| `test/<figure>.test.ts` | What would hurt if it broke |

## A new figure

1. `src/<figure>.ts`: the figure, and its interface. Look at `figures/maths/src/fraction.ts`.

   ```ts
   import { type Figure, type FigureBase, sum } from 'nabu/engine/figures/figure.ts';
   export interface ClockItem extends FigureBase { /** The face of a clock. */ figure: 'clock'; with: ClockValues }
   export const clock: Figure<ClockValues> = { wrong, values, odd, draw, says };
   ```

   | | Gives |
   |---|---|
   | `wrong` | What is wrong with how it is written |
   | `values` | Its numbers: their name, their range, and if they build or move |
   | `odd` | What makes no sense about numbers that are fine one by one |
   | `draw` | Its size and its items, in units of its own |
   | `says` | What it says of itself, in each of the six languages |

   An item called `handle` is a line whose end a slider can take hold of, with `"grab": "f"`. `handle2` is another one that moves with the same value, such as the other hand of a clock, and both have a `name`.

   A value that can't go the other way round, such as time, says why in `onward`: then nothing takes it back by going on by itself, and a slider still can.

   While it draws, `o.warm` and `o.cool` are the colours of the style for what has one by nature, such as light and water, `o.hot` a red, such as the liquid of a thermometer, and `o.glow` a strong yellow for what gives light itself, such as the Sun or a lamp. `o.second` is another colour than its own, for two things that are alike, such as those hands. A style says which they are once, in `nature`, and a kit can say others there, with `first` and `second` for the colours of its figures. A line gets a darker or brighter shade by itself where its colour would be too pale for the page. `strong: true` on an area gives it the colour for words, for what has to stand out on a pale one.

   `o.land` and `o.sea` are the two colours of a globe. For a figure in three dimensions, one piece is a `space`, with `at` as its left bottom corner in the units of the figure and `"when": 0` so that nobody sees its box, and others say `"in": "room"`, its name, to be in it, or the name of a `ball` to be on that. Look at `figures/maths/src/solid-shape.ts`.

   `o.room` is how much page it has, in pixels, for one that is laid out in another way where there is less. It is drawn as large as fits, up to 1080 wide, about as wide as other drawings, or as wide as the page if the figure has `full: true`. Work sizes out from that, and never from a size of the page that you write down. Numbers are read from the back of a room: some 45 pixels where they fit, and never too small to read where they don't. `o.tall` says if the page is tall, so a figure can draw less there. A piece that is only on the wide page has `"when": 0` on the tall one. `o.before` is how one of the same kind is written that is on screen before it, so that a note is there once.

   While it says itself, `there('shadow')` is false if a step hides that piece, so that nobody hears what nobody sees, and `there('value')` says if a number is written. It has `tall` and `room` too, to say what that page shows.
2. `src/index.ts`: its import, its name in `figures`, and its interface in `Item`: `FractionItem | ClockItem`.
3. `set.json`: its name, in the same order, and what it is for.
4. `examples/<figure>.json`, with a value that a slider moves if it has one, and a part in `guide.md`.
5. `npm run schemas`. In a folder of your own, `nabu schemas`.
6. `node --test tools/test/sets.test.ts "figures/*/test/*.test.ts"`, or `nabu test` in a folder of your own. Then look at it, in both themes, wide and tall: `nabu render figures/<set>/examples/<figure>.json -style clean,<set>`, and `-tall`.

## A new set

Make the folder with the files above, with the id of the set in `src/index.ts` the same as the name of the folder. There is no list to add it to: Nabu finds it. A project asks for it after its style: `clean,maths,<set>`.

- It can import its own files and `nabu/engine/…`, and no other set.
- The names of its figures can't be in another set.

**It worked if** `nabu figures` lists it, and `nabu style clean,<set> -for board` ends with its guide.
