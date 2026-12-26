A board is maths: axes, curves, equations and spaces, tied to a few named values.

- Name numbers in `values`. Everything else is a sum that uses them, such as `"at": ["n", "1 / n"]`. A step changes them with `set`, and whatever uses them moves.
- `"nabu": 1` at the top is the version of the format. Write it, so that this still opens when the format changes.
- Never write a result down. Let the board work it out: `{ "value": "area(x, 0, n, f(x))" }`.
- `functions` holds your own: `"f(x)": "(x - 2) ^ 2"`. There are sin, cos, tan, exp, log, sqrt, abs, min, max, round and pi, and also `sum(i, 1, n, …)`, `slope(x, at, …)`, `area(x, from, to, …)`, `repeat(x, start, n, …)` and `pick(i, a, b, …)`.
- `axes`, `space` and `equation` have a place in pixels, on a page of 1280 by 720. The caption takes the top 160. Each also needs a place in `tall`, on a page of 720 by 960. Everything else sits `on` axes or a space, in its units.
- Every item needs a `name` and an `about`, for people who click it.
- Steps have a `name`, one or two lines in `say`, and `show`, `set` or `write`. One new idea for each.
- `nudge: [right, down]` moves a label that is in the way, in pixels. For the tall version alone: `"tall": { "<id>": { "nudge": [0, 20] } }`.
- To draw something that is not a chart, such as a planet: put axes with `ticks: [0, 0]`, never `show` them but `hide` them in the first step, and draw on them with `path` (a circle is `"at": ["3 + cos(t)", "2 + sin(t)"], "to": "2 * pi"`), `line`, `area` and `dot`.
- `dials` gives viewers a slider for a value: `{ "price": { "name": "Price", "with": "chart", "from": 0, "to": 150, "step": 5, "say": ["Drag the price."] } }`. `step` is how much it moves at a time. `with` is the id of the item that has to be on screen for it to work, so not one that is hidden. Its `say` is a list of lines, and has to be true everywhere on the slider.
- `say` is one or two lines: about 50 letters each, or 35 if you want them to stay as they are on a tall screen.
- `motion` on a step says how what it shows or hides does it: `fade`, `slide`, `grow` or `draw`. Leave it out for most steps. Lines are drawn, bars grow and equations fade by themselves, because of what they are. `fade` suits what was there all the time, `draw` an equation that is being worked out. A `write` always moves its terms.
