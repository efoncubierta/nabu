A scene is a diagram of parts and arrows that unfolds in steps.

- **Leave out where things go**: no `at` and no `tall`. Nabu finds places for the wide picture and for the tall one (phones and tablets held upright), and saving writes them down. Give `at: [column, row]` only where a place means something, or to keep parts where they were; then the rest go around them. A part that a step moves needs an `at` to start from.
- `"nabu": 1` at the top is the version of the format. Write it, so that this still opens when the format changes.
- **Adding to a scene that has places**: give the new parts none. The old ones stay where they are, though a name may move to make room. To try a change before saving it, get the scene, change it in a file, and check and render that file.
- Columns go to the right and rows go down. In a view with solid parts, columns go down to the right and rows down to the left. `tall.change: { "<id>": { "nudge": [0, 20], "bend": "y" } }` changes something in the tall version alone. The tall version is narrow and its words are bigger, so if something is in the way there, try a shorter word first: `"tall": { "change": { "<arrow id>": { "label": "answer" } } }`.
- Arrows go from one part to another, and `label` says what they carry. If one turns a corner, `bend` is "x" (along the row first) or "y". `via: [[2, 0], [2, 3]]` sends it through those cells instead.
- Steps do the teaching. Each has a short `name`, what to `say`, what arrives in `show`, and what goes in `hide`. What no step mentions follows what it is attached to. A step can also make one part `become` another, send something along an arrow with `flow`, or `highlight` a few.
- `motion` says how what a step shows, hides or turns into something does it. Leave it out for most steps: every style has a way of its own. Choose one when it means something: `fade` for what was there and is only now noticed, `slide` for what comes from somewhere else, `grow` for what begins small, `draw` for what is being worked out. One or two kinds in a scene are plenty.
- `say` is one or two lines of about 45 letters. On a tall screen they are wrapped into three at most.
- For a video that is heard, write `say` as somebody would say it aloud: short sentences, and no brackets or signs. The step lasts as long as its sound, and what moves goes with it, so say what is seen moving.
- One new idea for each step, and three to six steps. The first step already shows something.
- The caption says what the picture can't. `alt` tells the whole story in words.
- `label` names a part for this story, and `about` is what people read when they click it. Without one they get the style's own words, so write it.
- `groups` draw a box around parts: `{ "id": "house", "label": "House", "around": ["kitchen", "cat"] }`. `around` takes other groups too, for a box in a box. Whatever stands inside a box has to be part of it.
- `background` is the paper, such as squares or one of a kit. It means nothing, so leave it out unless its `use` fits the whole scene.
- `legend: false` takes away the list of arrows at the bottom. Do that if their meaning is clear.
- No part for what you need? Use the nearest one with another `label`, or make the part: `-for kit` says how to add your own to a style, as data. Maths goes on a board (`-for board`).
- Write every word in the language of the project. The names of parts come in it by themselves, in English, Spanish, French, Italian, German and Portuguese.
- Never write a number that is made up, unless the caption says so.
