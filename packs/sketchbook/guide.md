# Sketchbook

Pencil and crayon on squared paper. The dark theme is chalk on a blackboard. Made for explaining the world to children. Its own nine parts are about water and weather, and any kit goes on it.

- **Colour means something.** `water`, `air`, `heat`, `land`, `life`, and `hot` for a red, such as the liquid of a thermometer. Pencil lines are always `outline` or `ink`.
- **Things are drawn, not dropped.** The outline comes first and the crayon follows. That is `draw`, and what happens if a step has no `motion`. With another one a part is a cut-out: `slide` pushes it in by hand, a little crooked, `grow` stands it up from the paper, and `fade` lets it come through. On boards and slides it is the same, but nothing is cut out unless a step or a slide asks.
- **The shake is fixed.** It depends on the part and the distance along the line, never on chance, so every export is identical.
- **The crayon misses the outline a little.** Keep it that way.
- **Four arrows**, different in line and head: `warms` (wavy), `rises` (bubbles, double chevron), `falls` (dashes, solid head), `flows` (a tube, hollow head).
- **Type is Andika**, designed for people learning to read. One family, two weights, open licence.
- **Steps last longer** than an adult needs. Young readers need the time.
- **Say it the way you would say it out loud.** "Too heavy to float? Down it comes."

Slides have a big title, one big drawing and squared paper behind. The code layout uses the same letters as everything else, for recipes and step-by-step instructions.

To add a part, draw it in `DRAW` in `src/art.js` inside about 120 by 100, then give it a line in `PARTS`, a width in `WIDTH` in `src/kit.js` and a name in `src/types.ts`. Its names in other languages go in `words.json`.

Most new parts belong in a kit instead, where they are data: `nabu style sketchbook -for kit`.
