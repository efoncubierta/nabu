# Values

On a board, a part can follow a number: a hand turns, and counters come and go. The part says in `takes` which values it knows and how far they go, and a shape names one.

- `turn: "angle"` turns a shape clockwise, in degrees, about the point `about`. Draw a hand straight up from 0, 0.
- `repeat: { "times": "count", "step": [29, 29], "columns": 5 }` draws a shape as often as the number says, in rows of five.
- Say in `use` what each value means. Whoever makes a board sees only that.
- The part has to fit its box wherever the values are.
- In a scene or on a slide nobody gives it a value, so it is drawn at the end of the range: the frame full, the hand straight up.
