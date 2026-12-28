# 0022: A part of a kit may name a value, and its shapes follow it

**Proposed**, 28 December 2026. Nothing of this is built. It adds to [0011](0011-kits-are-data.md), and uses what [0020](0020-motions-on-boards-and-slides.md) did for boards.

**Why.** A board can move a dot or the tip of a line with a value, and a viewer can move the value. That is enough for a point on a number line. It is not enough for a picture that is made of drawings: a hand on a clock, a spinner, ten counters in a ten frame that fill up as a number grows. Those are the pictures that people reach for when they teach counting and time, and a kit already holds good drawings of things. But a board does not place the parts of a kit at all, and a part is a fixed drawing. Whoever wants a clock today draws it again, line by line, in every board.

**Decision.**

- **A part may take values.** It says so with `takes`: a name for each, and the range it works in. A part that takes nothing is what it was.
- **A number in a shape may be a name.** Where a shape had a number, such as `turn: 30`, it may have the name of a value it takes, such as `turn: "angle"`. Two things use it:
  - `turn`, in degrees clockwise, on any shape. A line or a shape turns about `about`, which is the middle of the part unless it says.
  - `repeat: { times, step, columns }`, which draws a shape again and again, each one `step` further than the last, and `columns` of them before the next row. `times` is a number or a name. Nothing is drawn for 0, and a fraction is rounded, because there is no half a counter.
- **A board puts a part on its axes or on the page** with an item of kind `part`. It says which part, where, how big, and what each value it takes is: a sum of the values of the board, `with: { angle: "m * 6" }`. Everything the board already does with values follows: steps change them, a slider or a switch moves them, a viewer can take hold of a dot, and the picture is a pure function of time.
- **The checker looks at the ends.** A part is checked where its values are at their lowest and highest, and wherever a slider can leave them, as it is for the camera of a space.
- **It stays data.** The engine works out the shapes for the values it is given, and runs nothing from the kit. A style draws what comes out with its own pen, as it does for any part.
- **Boards only.** Scenes of nodes and arrows are a separate question, and not decided here.

**A small example.** A kit part for the hand of a clock, and one for a frame of counters:

```json
"hand": {
  "name": "Clock hand", "role": "main", "use": "A hand that turns about its end. 0 is straight up.",
  "takes": { "angle": { "from": 0, "to": 360 } },
  "shapes": [ { "kind": "line", "points": [[0, 0], [0, -48]], "turn": "angle", "about": [0, 0] } ]
},
"counters": {
  "name": "Counters", "role": "main", "use": "Round counters in rows of five, to show a number up to ten.",
  "takes": { "count": { "from": 0, "to": 10 } },
  "shapes": [
    { "kind": "box", "at": [0, 0], "size": [150, 60] },
    { "kind": "circle", "at": [-60, -15], "r": 11, "fill": "main", "repeat": { "times": "count", "step": [30, 30], "columns": 5 } }
  ]
}
```

and on a board:

```json
"values": { "n": 3, "m": 15 },
"dials": { "n": { "name": "How many", "with": "frame", "from": 0, "to": 10, "step": 1, "say": ["Move the slider.", "Count the counters."] } },
"items": [
  { "id": "frame", "kind": "part", "part": "counters", "at": [400, 360], "size": 300, "name": "The frame", "about": "Rows of five.", "with": { "count": "n" } },
  { "id": "minute", "kind": "part", "part": "hand", "at": [900, 360], "size": 200, "name": "The minute hand", "about": "The long hand.", "with": { "angle": "m * 6" } }
]
```

A slider for `n` fills the frame. `m` is minutes, so the hand goes round once an hour, and a dial for `m` with `grab` could take hold of it, if `grab` learns to take hold of a part as well as a dot.

**Weighed.**

- *Several parts placed by hand.* It needs nothing new, and works for a story with fixed steps: ten counters shown one at a time. It does not follow a slider or a switch, or a viewer who takes hold of something, because that would need a part for every possible state: sixty hands for a minute hand, and a step or a hidden copy for every value. Fine for a talk, wrong for something to move.
- *A new drawing in every style*, as `dot` and `bar` are. It would look best, since each style could draw a hand with its own pen. But a new thing in a pack costs a drawing, a size, a line in the parts list and a name in `types.ts` and `words.json`, and for each style. The list would be fixed by whoever writes the styles: nobody could bring a spinner that is a pear. That is the problem [0011](0011-kits-are-data.md) was made to avoid.
- *Board items only*: `hand`, `counters` and `spinner` as kinds of item, drawn with the pen of the board. The cheapest, and enough for a clock. Counters would be plain circles in every kit, and a lesson about apples would need another item for apples. It also grows without end: each new kind of thing that follows a value is a change of the engine.
- *The slider moving a whole part*, with a start and an end picture. Easy to say, but a hand between two pictures is not a turn, and a hand that goes round more than once is not two pictures.

**Cost.**

- The types and the check of a kit: `takes`, `turn` and `repeat` on shapes, with the rule that every name is a value the part takes, that `times` stays under the limit of shapes of a part (60 now, so 60 less the rest), and that a part with `blocks` says what its solid view does. For now, without blocks it stands as a cut-out of what it is at the moment, as it does.
- `art()` in `kits.ts` takes the values and gives lines. It has to stay quick, because a board draws it at every frame.
- A board item of kind `part`, its check in `validate` and `findings`, its place in the tall version, its box for the checker, and its name and `about` for a viewer who chooses it. Choosing and `choosable` need nothing new.
- Which pen draws it: the pen of the board, so that it looks like its curves and dots, or the way that scenes draw parts, with its own thickness and shadow. This is open. The first is less work and more even; the second makes a hand look like the other things of the kit.
- The design system needs a page for it, and `api/guides/kit.md` and `board.md` a paragraph each.
- Every part that comes with Nabu and takes a value needs its words in six languages, written by a model until a person reads them. A hand and counters come first, for a clock and a ten frame.
- About three days of work, most of it in the check and the tests.

**What the format needs.**

- **No entry in `UPGRADES`.** `takes`, `repeat` and the item `part` are new and optional, and nothing that was written before changes its meaning: a number is still a number. `FORMAT` stays at 1.
- `turn` of a circle or a box now also takes a name. The extensions that read the shapes of a kit can meet a string where they had a number, so `extend.Format` goes up with it, as [the runbook](../runbooks/change-the-format.md) says.
- An older Nabu refuses a kit or a board that uses them, because it knows no field of that name. The release notes say so, and it is worth a line in the answer of the check.

**What follows.**

- A board is the first place, and the only one now. The same part in a scene of nodes and arrows, a clock on a map or a meter on a machine, would need a value in a scene. That is a next step, with its own decision.
- A hand that goes from 350 to 10 turns the long way round, because the value does. A kit author who wants the short way gives a value that counts round, or uses `drag: 'round'` on a slider.
- Whoever uses it keeps what [0020](0020-motions-on-boards-and-slides.md) says: what is on axes keeps to them, and the last picture of a step is always the same, so that stills, print and the checker know nothing about how it got there.
