# 0026: A figure says what it is, and becomes items

**Accepted**, 30 December 2026. Built, with the first one: `fraction`. It changes one thing in [0022](0022-values-drive-parts.md), and uses what that did for values.

**Why.** A drawing of three eighths was a list of rectangles and lines at places. It did not know that it was three eighths, so nobody could ask it for five, and its text for whoever can't see it was written apart and could say something else. Whoever wrote it, a person or a model, wrote thousands of letters, and again for the next one.

**Decision.**

- **One new kind of item, `figure`**, which says which figure it is and gives its values: `{ "id": "f", "kind": "figure", "figure": "fraction", "with": { "parts": 8, "taken": 3 } }`.
- **A figure is a small program that turns its values into items that a board has already**, before anything else looks at the board. Styles, themes, steps, motions, sliders, print and the checker know nothing about it.
- **What changes in 0022.** It refused `hand` and `counters` as kinds of item, because each needs a drawing in every style and the list grows without end. Here there is one kind, and no style has to draw it. What 0022 decided for the parts of kits stays: a kit is data, and nobody can write a figure in one.
- **Two sorts of whole numbers.** One that `builds`, such as in how many parts a fraction is cut, changes how many things there are, and goes in whole steps also on its way. One that `moves`, such as how many have colour, flows. Both are sums of the values of the board, so a step or a slider can change them.
- **Pieces are made for the most there can ever be**, which is worked out from the steps and the sliders, and each is there while it is needed. So every piece keeps its name whatever the values are, and what is on screen is still a pure function of time.
- **It refuses what makes no sense**, in every step and at every place where the sliders that matter can be together, and says where it was and what to write.
- **Its pieces have names**: `f.part3`, `f.value`, or `f.row2.part3` where some are compared. A step can show, hide or light one. `f` is all of it, and it comes in at once. With `choosable`, a viewer chooses a piece, whose name says which one it is and never if it has colour.
- **It says itself, in six languages, from its values at that moment.** `tells: "look"`, the usual one, says what there is to see: into how many parts, and how many have colour. `"value"` says the fraction too. What is written in the picture is said in both. A value that a quiet slider moves is left out.
- **So a board with a figure may leave out `alt`.** If there is one, it is said first, and then the figures on screen. One can't take the place of the other: the figure is always right about its values, and only the author knows the story.
- **It finds its place, wide and tall.** Those without a place share the page. An author can give `at` and `size`, and others in `tall`.

**How to add one.** A file in `packages/engine/src/figures` with five functions, a line in `FIGURES`, and its values in `FigureItem`:

| | Gives |
|---|---|
| `wrong` | What is wrong with how it is written |
| `values` | Its numbers: their name, their range, and if they build or move |
| `odd` | What makes no sense about numbers that are fine one by one |
| `draw` | Its size and its items, in units of its own |
| `says` | What it says of itself, in a language |

An item called `handle` is a line whose end a slider can take hold of, with `"grab": "f"`. Then `npm run schemas`, a line in `api/guides/board.md`, and its tests in `figures.test.ts`.

**Weighed.**

- *Programs outside Nabu that write today's items.* Quickest, but once made they are lines again: nothing can change their values.
- *An engine that works out any drawing from rules.* The most powerful, and long before there is anything to see.
- *Figures as data in a kit.* Anybody could bring one, but a language to draw in would have to be made, checked and kept.
- *Drawing the pieces again for each moment*, instead of making the most there can be. Fewer items, but steps, motions and the checker count on a list that stays the same.
- *A slice of a circle as a new kind of shape.* It is an `area` between two sums, so no style had to change.

**What the format needs.** No entry in `UPGRADES`: old boards say what they said. `alt` and `tall` can be missing now, a place of an equation can be a sum, and there is a kind of item that extensions haven't seen, so `extend.Format` went from 3 to 4. An older Nabu refuses a board with a figure.

**What it leaves out.** Parts with colour that are not the first ones, more than one colour, a square cut into other rows and columns than its own, 3 of 8 apples, and choosing a whole figure among several. The words in five languages were written by a model until a person reads them.
