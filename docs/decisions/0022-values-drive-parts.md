# 0022: A part of a kit may name a value, and its shapes follow it

**Accepted**, 28 December 2026. Built. It adds to [0011](0011-kits-are-data.md), and uses what [0020](0020-motions-on-boards-and-slides.md) did for boards. [0026](0026-figures.md) changes one thing: there is a new kind of item after all, `figure`, which becomes items that a board has already, so no style has to draw it.

**Why.** A board can move a dot or the tip of a line with a value, and a viewer can move the value. That is enough for a point on a number line. It is not enough for a picture that is made of drawings: a hand on a clock, a spinner, ten counters in a ten frame that fill up as a number grows. Those are the pictures that people reach for when they teach counting and time, and a kit already holds good drawings of things. But a board does not place the parts of a kit at all, and a part is a fixed drawing. Whoever wants a clock today draws it again, line by line, in every board.

**Decision.**

- **A part may take values.** It says so with `takes`: a name for each, and the range it works in. A part that takes nothing is what it was.
- **A number in a shape may be a name.** Where a shape had a number, such as `turn: 30`, it may have the name of a value it takes, such as `turn: "angle"`. Two things use it:
  - `turn`, in degrees clockwise, on any shape. It turns about `about`. Left out, a circle or a box turns about its own middle, as it always did, and a line or a shape about the middle of the part.
  - `repeat: { times, step, columns }`, which draws a shape again and again, each one `step` further than the last, and `columns` of them before the next row. Without `columns`, each goes the whole step further. `times` is a number or a name. Nothing is drawn for 0, and a fraction is rounded, because there is no half a counter.
- **A board puts a part on its axes or on the page** with an item of kind `part`. It says which part, where, how big, and what each value it takes is: a sum of the values of the board, `with: { angle: "m * 6" }`. Everything the board already does with values follows: steps change them, a slider or a switch moves them, and the picture is a pure function of time.
- **On axes, the size is in their units**, so that a hand fits its clock in the tall version too. On the page both the place and the size are in pixels, and `tall` gives others.
- **An item may give a part another colour**, with `role`: the two hands of a clock, or counters of two kinds. It takes the place of the part's own role, and of no other.
- **The pen of the board draws it.** The shapes grow with the part, and the lines stay as thick as the curves and the dots beside them. See below.
- **A slider can take hold of a part that turns**, with `grab`. What the viewer holds is the point of the turning shape that is furthest from where it turns, so nobody has to write where the tip of a hand is. A part where nothing turns has no such point: counters are moved with the slider.
- **The checker looks at the ends.** A part of a kit is checked over the whole range of its values, because a hand reaches furthest somewhere on the way. A board is checked in every step and wherever a slider can leave it, and a value outside what the part takes is a finding. A value that only turns something all the way round may be any number.
- **Where nobody gives a value, it is at the end of its range:** in a scene, on a slide or on the sheet of a kit. So a frame is seen full, and a hand straight up.
- **It stays data.** The engine works out the shapes for the values it is given, and runs nothing from the kit. A style draws what comes out with its own pen, as it does for any part.
- **Boards only.** Scenes of nodes and arrows are a separate question, and not decided here.

**A small example.** A kit part for the hand of a clock, and one for a frame of counters:

```json
"pointer": {
  "name": "Pointer", "role": "main", "use": "A hand that turns about its end. 0 is straight up.",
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
  { "id": "minute", "kind": "part", "part": "pointer", "at": [900, 360], "size": 200, "name": "The minute hand", "about": "The long hand.", "with": { "angle": "m * 6" } }
]
```

A slider for `n` fills the frame. `m` is minutes, so the hand goes round once an hour, and a dial for `m` with `"grab": "minute"` takes hold of its tip.

**Weighed.**

- *Several parts placed by hand.* It needs nothing new, and works for a story with fixed steps: ten counters shown one at a time. It does not follow a slider or a switch, or a viewer who takes hold of something, because that would need a part for every possible state: sixty hands for a minute hand, and a step or a hidden copy for every value. Fine for a talk, wrong for something to move.
- *A new drawing in every style*, as `dot` and `bar` are. It would look best, since each style could draw a hand with its own pen. But a new thing in a pack costs a drawing, a size, a line in the parts list and a name in `types.ts` and `words.json`, and for each style. The list would be fixed by whoever writes the styles: nobody could bring a spinner that is a pear. That is the problem [0011](0011-kits-are-data.md) was made to avoid.
- *Board items only*: `hand`, `counters` and `spinner` as kinds of item, drawn with the pen of the board. The cheapest, and enough for a clock. Counters would be plain circles in every kit, and a lesson about apples would need another item for apples. It also grows without end: each new kind of thing that follows a value is a change of the engine.
- *The pen of a scene*, which draws a part and then makes all of it larger, lines too. We drew a clock and a ten frame both ways, in both styles. On a board a part is often five times as wide as in a scene. With that pen the lines around the counters became as heavy as the numbers beside them, a thin hand was nearly all outline, and in Sketchbook the colour slid out of its outline, because the shake grew as well. With the pen of the board, the rim, the hands and the frame look drawn by one hand in one go. What it costs: a part on a board has thinner lines than the same one on a slide next to it.
- *The slider moving a whole part*, with a start and an end picture. Easy to say, but a hand between two pictures is not a turn, and a hand that goes round more than once is not two pictures.

**What it took.**

- `takes`, `turn`, `about` and `repeat` in the types and the check of a kit: every name is a value that the part takes, every value is used, and there are at most 60 shapes when all that repeats is there. The `blocks` of a part don't follow its values.
- `art()` in `kits.ts` takes the values and gives lines. Each line keeps its number whatever the values are, so a pen that shakes draws a counter in the same way when there is one more.
- A style draws a part on a board with `part` in its `board`. One without it can't, and the check says so. `dress` leaves the parts of the kits in `data`, for the board to work out.
- A project of this repository can name kits after its style, `sketchbook,everyday`, as everywhere else.
- Everyday has `hour-hand`, `minute-hand` and `counters`, and a colour for them, `count`. The words in five other languages were written by a model until a person reads them. `projects/hands-on` has a clock and a ten frame.

**What the format needs.**

- **No entry in `UPGRADES`.** `takes`, `repeat` and the item `part` are new and optional, and nothing that was written before changes its meaning: a number is still a number. `FORMAT` stays at 1.
- `turn` of a circle or a box now also takes a name. The extensions that read the shapes of a kit can meet a string where they had a number, so `extend.Format` went from 2 to 3, as [the runbook](../runbooks/change-the-format.md) says.
- An older Nabu refuses a kit or a board that uses them, because it knows no field of that name. The release notes say so, and it is worth a line in the answer of the check.

**What follows.**

- A board is the first place, and the only one now. The same part in a scene of nodes and arrows, a clock on a map or a meter on a machine, would need a value in a scene. That is a next step, with its own decision.
- A hand that goes from 350 to 10 turns the long way round, because the value does. A kit author who wants the short way gives a value that counts round, or uses `drag: 'round'` on a slider.
- Whoever uses it keeps what [0020](0020-motions-on-boards-and-slides.md) says: what is on axes keeps to them, and the last picture of a step is always the same, so that stills, print and the checker know nothing about how it got there.
