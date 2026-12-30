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

   An item called `handle` is a line whose end a slider can take hold of, with `"grab": "f"`. `handle2` is another one that moves with the same value, such as the other hand of a clock, and both have a `name`. The piece called `value` is what the figure writes about itself: `says` knows if it is on screen. `tools.second` is another colour of the style, for a figure that needs two. `draw` and `says` both know if the page is `tall`, so a figure can draw less there and say so. A piece that is only on the wide page has `"when": 0` on the tall one.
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
