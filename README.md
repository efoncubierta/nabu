# Nabu

Describe a scene once, and get a picture, a step-by-step player, a portrait version for phones, slides and a video. What it looks like is a separate piece, so the same scenes can serve a blog, a talk or a manual.

Nabu was the Mesopotamian god of scribes.

> **Not released yet.** The name may still change. The licence is [Apache 2.0](LICENSE), and the typefaces have their own: see [NOTICE](NOTICE).

## One idea, in every form

[How far is the Moon?](examples/how-far-is-the-moon) is an article, four drawings and a talk. One command makes everything from them:

```bash
cd examples/how-far-is-the-moon
nabu make all article.md -theme dark -subtitles picture -o ~/moon
```

- **A page to read**, with the drawings in their place. In one of them the reader puts the Moon where they think it is.
- **Slides**, in one file that opens anywhere.
- **The video**, wide and tall. The notes of the talk say how long each moment lasts, and are its subtitles.
- **A picture to share**, with the title.

Change a number in a scene, run it again, and it is right in all of them. [Write your own](docs/runbooks/write-an-article.md).

## For agents, and for people in a terminal

```bash
npm run programs                  # builds nabu and nabu-server into dist/bin; needs Go
export PATH="$PWD/dist/bin:$PATH"

nabu styles                       # what there is to draw with
nabu style clean -for scene       # its parts, how to write a scene, and an example
nabu check scene.json             # what is wrong; -fix clears what small moves can clear
nabu render scene.json -all       # every step on one picture; -tall for phones, -format outline for words
nabu catalogue                    # look at the styles, the kits and what is saved, in a browser
nabu mcp                          # the same, as MCP tools
```

`nabu` is small and draws nothing itself. It asks a server, and starts one for the folder if there is none. The server needs Google Chrome. To share one, run `nabu serve` and set `NABU_URL` and `NABU_TOKEN` elsewhere.

For an MCP client, the command is `nabu` with the argument `mcp`, run in your project's folder.

Make files from it without saving anything, with kits of your own if you like:

```bash
nabu make video scene.json -style clean,garden -kit garden.json
```

A video can be heard: give a sound for each step, or for some, in MP3, WAV or Ogg. Each step lasts what it takes to say it, and what moves in it goes with the words. The voice is yours, or that of any program: Nabu makes none. [How it does it](docs/decisions/0033-a-video-that-is-heard.md).

```bash
nabu make video scene.json -style clean -sound 1=first.mp3 -sound 2=second.mp3 -tall
```

**A talk is a video too.** Write a deck with its notes, as you would for a room, and one command makes an MP4 of it. Each stop lasts as long as it takes to say its notes, or as long as its sound, and one slide takes the place of the next as it does live:

```bash
cd examples/how-far-is-the-moon                       # a talk of a minute and a half
nabu make video decks/talk.json                       # silent, with time to read
nabu make video decks/talk.json -theme dark -tall -subtitles picture
nabu render decks/talk.json -format outline           # its stops, with what to say at each one
nabu make video decks/talk.json -sounds voice/        # 1.mp3, 2.mp3 and so on, by stop
```

Without `-subtitles` nobody can read the notes. `-subtitles file` writes them in a `.vtt` beside the video. [Why it is so](docs/decisions/0037-a-talk-is-a-video.md).

Or save scenes in a project, and make files from it:

```bash
nabu project how -style clean
nabu save how scene.json          # every save is a revision; nabu patch changes a little
nabu export how material          # files that any web page can show, without a server
nabu view how
nabu export how video -of one-description
```

[The player](packages/player/README.md) puts a material in your own site, with two HTML elements. Projects are kept in SQLite, or in PostgreSQL if you have one. Finished files go to a folder or to [a bucket](docs/runbooks/finished-files.md). A program with many customers gives each one [a workspace](docs/runbooks/run-a-server.md#for-a-program-around-nabu), which the others can't see.

**Extensions** add to a server what Nabu doesn't have: kinds of document, exports, rules, kits and styles. Their code is JavaScript, and runs in a closed page inside Nabu: see [how to make one](docs/runbooks/make-an-extension.md).

**Kits** are parts, colours and backgrounds that go on a style, as data: nobody's code runs. Five come with Nabu, in six languages: Everyday, Software, Business, Home energy and Euros. Anybody can make one, and install one that somebody else made:

```bash
nabu kits                                          # the ones there are
nabu install my-kit.json                           # or an https address
nabu project shop -style clean,software,business   # a style, and the kits on it
```

[This runbook](docs/runbooks/make-a-kit.md) makes one.

**Figures** are drawings that know their values: a fraction that draws its parts, a clock whose hands go together, or a circuit whose bulbs shine as its cells and switches say. They say themselves to whoever can't see them. They come in sets, which go after a style like kits. Two come with Nabu: `maths`, with fractions, clocks, number lines and equal groups, and `science`, with circuits, light, day and night, and heat:

```bash
nabu figures                                       # the sets there are, and what is in each
nabu project school -style clean,everyday,maths    # a style, a kit and a set of figures
```

[This runbook](docs/runbooks/make-a-figure.md) adds a figure, or a set of your own.

**With Docker**, nobody needs Chrome or ffmpeg: `npm run image` builds the server with everything, and [this runbook](docs/runbooks/run-a-server.md) runs it with Docker, compose or Helm.

## For projects in a folder

Scenes and decks are JSON files, the same that `nabu save` takes, or TypeScript modules. With JSON, one file works in both places, so prefer it.

Needs Node 24 or later. Pictures and video also need Go, ffmpeg and Google Chrome.

```bash
node bin/nabu.js dev        # every project's catalogue, at http://localhost:4321
node bin/nabu.js build      # the catalogues as files, in dist/<project>/site
node bin/nabu.js json       # scenes and decks as JSON, to save in a server
node bin/nabu.js test       # contrast, tokens, parts, arrows, scenes, and that the layers stay apart
node bin/nabu.js image -project how-it-works -scene one-description          # PNG, light and dark; -h lists every option
node bin/nabu.js video -project how-it-works -scene one-description -to 20   # MP4
```

It works on the folder you run it from: that folder's `projects/`, `packs/`, `kits/` and `figures/`, and it writes to its `dist/`. If the folder is itself a project, with a `project.json`, it works on that one.

To use it from another repository beside this one, add `"dependencies": { "nabu": "file:../nabu" }` to its `package.json` and run `npm install`. Its scripts can then say `nabu dev`.

## Where things are

[AGENTS.md](AGENTS.md) has a map of the folders and the rules. [docs](docs) has [how it is put together](docs/architecture.md), [the decisions](docs/decisions/README.md), [the runbooks](docs/runbooks/README.md), [the plan](docs/plan.md), and [how agents reach it](docs/agents.md).

## Adding a diagram

1. Copy a file in `projects/<project>/scenes/` and change the parts, arrows, steps and the portrait layout. It appears in the catalogue by itself.
2. Run `node bin/nabu.js test`. It lists every overlapping label and hidden arrowhead, by step.
3. Run `node bin/nabu.js image -project <project> -scene <folder>/<name>`. Add `-all` for every step, `-tall` for portrait, `-format svg` for a file with its fonts inside. It prints the alt text to paste into a post.

## Adding a board of maths

A board is a scene too, so it gets the same player, checker and exporter. It is for equations, curves, bars, areas, vectors, grids, and points and surfaces in 3D space. Start from `projects/little-science/scenes/numbers/bath.ts`.

- **Values drive everything.** Name a few numbers in `values`, and write sums that use them: `at: ['n', '1 / n']`. A step says `set: { n: 64 }`, and whatever uses `n` moves there.
- **Items:** `axes`, `curve`, `bars`, `area`, `vector`, `dot`, `arc`, `grid`, `line`, `path`, `space`, `surface`, `face`, `part`, `figure` and `equation`. Curves, bars, areas and arrows sit `on` a set of axes. A vector or dot carried `by` a grid goes where its matrix sends it.
- **Bars:** give the `names`, and `y` as a sum of `i`, the number of the bar. `pick(i, 3.2, 2.3, 1.4)` reads from a list. Add `digits` to write each number on its bar, and `write` to say it in other units, such as `100 * chance(i)` with `unit: '%'`. The bars stand at 1, 2, 3 along the axes.
- **Areas:** `y` is the curve on top and `base` is the one below, or zero. `from` and `to` can be values, so an area can grow. To write how big it is, use `area(x, a, b, …)` in an equation or a label. See `numbers/bath`.
- **Functions are real.** Define them in `functions`: `'loss(x)': '(x - 2) ^ 2'`. Then use `loss(w)` anywhere, even in `set`. There are the usual ones (`sin`, `exp`, `log`, `tanh`…), and four that bring their own letter: `sum(i, 1, n, i ^ 2)`, `slope(x, 2, loss(x))` for the derivative at 2, `area(x, 0, 1, loss(x))` for the integral, and `repeat(x, 5, n, x / 2)`, which starts at 5 and halves it `n` times.
- **Equations are data:** `[{ id: 'n', is: 'n' }, ' = ', { over: ['1', { value: 'n' }] }]`. There are fractions (`over`), powers and indices (`base`, `sup`, `sub`), roots, matrices, and live numbers (`value`). Rewrite one with a step's `write`: terms with the same `id` move to their new place, and the rest fades.
- Every item needs a `name` and an `about`, for people who click it.
- **3D:** a `space` is a box with a camera. `turn` goes round it and `tilt` lifts the eye, both in degrees, and `lens` makes far things smaller. All three can use values, so a step can move the camera: with `turn`, `tilt` and `lens` at 0 it is a flat picture. Dots, lines and vectors sit in it with three numbers: `at: [3, 8, 5]` is across, deep and up. `labels: ['x', 'y', 'z']` names the three directions. Names stay on the side of the viewer, and one you can't see from here has no name. Keep them short, for phones. Add `drag: 'round'` to the slider for `turn`, and people can turn the box by dragging the picture. In a step, nothing may overlap. While somebody turns it, things may pass in front of each other.
- **Surfaces and paths:** a `surface` is ground over the floor of a space: `z: 'loss(x, y)'`. Paler is lower, and the light comes from the viewer's left. A `path` is the way of a moving point: sums of `t`, `from` and `to`. It works on axes too, so a circle is `['cos(t)', 'sin(t)']`. What goes behind a hill turns faint, so nobody loses it, but no step may end with a dot hidden. `open: true` leaves out the box around a space.
- **Solids:** a `face` is one flat side of a solid in a space: `corners: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]`. Six make a box. The corners are sums, so with a value for the angle a flat net folds into a cube. What is nearer covers what is behind, and light falls on it from the viewer's left. `clear: true` makes it glass. A `label` is written in the middle of the side, while it can be read from there. Sides may share an edge, and none may go through another.
- **Photos:** a `photo` lies below everything: `at`, `size`, a `source` that is written out as `data:image/jpeg;base64,…`, and a `credit` that says whose it is. Axes in the same place let lines and circles point at what it shows.
- **Sliders:** `dials: { T: { name: 'Temperature', with: 'heat', from: 0.2, to: 5, step: 0.1, digits: 1, say: ['Your turn.'] } }` lets viewers move the value `T` while the item `heat` is on screen. `say` takes the place of the caption once they do, so it has to be true everywhere on the slider. The checker tries nine places along it, in every step. Going to a step, playing or pressing Escape puts the scene's own value back. Slides show the slider too. Pictures, video and PDFs don't.
- **What goes on by itself:** `runs: { hour: { from: 0, to: 24, seconds: 12 } }` lets the value `hour` go round while something that it moves is on screen. It starts from the value of the step, which is also what pictures and PDFs show. A video shows it going. `back: true` goes there and back, `wait: 2` stays two seconds at each end, and `steps: [2, 3]` says in which steps. If the end looks different from the beginning, the checker refuses the jump unless you write `jump: true`; it also refuses what would flash. `step: 1` says where it can stop, if it has no slider. Viewers stop everything that moves on the page with one button, and it stops by itself when they choose something or move the same value. For whoever asked for less motion, nothing starts until they press the button. The caption has to be true all the way round, or give it a `say` of its own. See `projects/hands-on`, and [why](docs/decisions/0032-values-that-go-on.md).
- **A point or a hand that moves:** add `grab: 'point'` to a slider, with the id of a dot, a line or a vector on axes, and viewers can take hold of that dot, or of the tip of that line, and move it, with a mouse or a finger. The value goes to the step of the slider that puts it nearest to the pointer, so it works for a point on a number line and for a hand that turns, with a full turn of the value and `drag: 'round'`. A hand can go round more than once: with `from: 0, to: 1440` for minutes, it goes on past the top into the next hour, and stops at the ends without `drag`. `as: 'time'` writes such a value as `7:25`. The handle is a slider in the picture, named like the slider: the arrow keys move it by one `step`, Home and End go to `from` and `to`, and Escape gives the scene its own value back. It reports with the same `turn` event as the slider under the picture. `projects/hands-on` has a number line and a clock.
- **Parts:** `{ id: 'frame', kind: 'part', part: 'counters', at: [640, 380], size: 760, with: { count: 'n' }, … }` puts a drawing of the style or of a kit on the board, on the page or `on` axes. A part of a kit can follow the values of the board: a hand turns, and counters come and go. `with` says what each value is, and `role` gives it another colour. `grab` can take hold of a part that turns. See `projects/hands-on`, and [why](docs/decisions/0022-values-drive-parts.md).
- **Figures:** `{ id: 'f', kind: 'figure', figure: 'fraction', with: { parts: 8, taken: 3 } }` is a fraction. It draws its parts, finds its place, wide and tall, and says itself to whoever can't see it, so such a board can leave out `alt` and `tall`. Its values can be sums, for steps and sliders. The project has to ask for its set after the style: `"pack": "sketchbook,maths"`. The set `maths` has `fraction`, `clock`, `number-line` and `groups`. See `projects/hands-on/scenes/equal-parts.ts`, and [why](docs/decisions/0026-figures.md).
- **Words that follow a value:** an `equation` with `on` stands on axes, at two sums.
- **A clock:** the hour hand moves with the minutes too, `(h + m / 60) * pi / 6`. `thick: true` on a line makes it a heavy one, and a short one keeps its handle away from the other. See `projects/hands-on`.
- **Fine lines:** `rules: [0, 5]` on axes draws a faint line across at each 5 of the y axis, behind what is on them, and `[1, 1]` makes squared paper. `thin: true` on a line or a path makes it one dark, narrow line without its colour: the side of a shape, or a mark on a scale. `dark: true` on an area makes it dark whatever its colour, for a shadow.
- **A quiet slider:** `quiet: true` on a slider keeps its number to itself, for a page that asks "put the point at 37". It is not written beside the slider, and a screen reader says how many steps from the start it is, `Step 7 of 20`, in the words of the player. That holds for the slider and for the handle in the picture, and `aria-valuenow`, `aria-valuemin` and `aria-valuemax` count steps too. The `turn` event has the number, and `values()` of the player gives every value as it is now. To start from another one, call `turn(value, to)`. The checker finds a label, an equation or a bar that writes the number.
- **Switches:** `dials: { answer: { kind: 'switch', name: 'Show the sum', with: 'sum', role: 'heat', say: ['Flip it.', 'What changes?'] } }` is a value that is 0 or 1, with a switch for it under the picture. Tap it, or press Space or Enter, and it turns over; Escape gives the scene's own value back. With `grab: 'point'` it is in the picture as well, on the item it moves, and a tap there turns it over. Leave out `from`, `to`, `step`, `digits`, `unit` and `drag`, and write a `say` that is true in both states. Use the value in a sum, such as `n * on`, to make something appear or move. It reports with the same `turn` event as a slider, with `to` 0 or 1. The checker tries both states in every step.
- **Choosing an item:** every item of a board can be chosen by a viewer, with a click, a tap, Enter or Space, and the player reports it with the `choose` event, as for a part of a scene. To ask which of some items, put `choosable: true` on those, and only they can be chosen: the rest stay plain picture, and `choose(id)` of the player ignores them. A viewer who uses a screen reader hears the `name` of the item, so keep it from telling the answer, and what they read when they choose it is `about`.

## Making slides

A deck is a file in a project's `decks/` folder. Start from `projects/how-it-works/decks/what-nabu-does.json`. For a talk of fifteen slides with a bit of everything, see `projects/why-caches-lie`.

- **A slide plays a scene or shows words.** `{ scene: 'one-description', from: 2, to: 3 }` plays those steps, one per click. `{ layout: 'title', title: '…', part: 'result' }` uses a layout: `title`, `section`, `statement`, `points`, `code`, `compare`, `number`, `quote`, `cards`, `picture` or `close`. Every style has them all, so a deck can change style if its parts exist there.
- **`fill: true`** on a `title`, `section`, `statement` or `close` makes the words large and lets the part go off the edge. `'foot'` is a horizon, and `'corner'` is something that leaves. `background` on the deck goes behind all the slides with words. [Why](docs/decisions/0039-slides-that-fill.md).
- **`code`** shows all the code first. Then each of its `marks`, such as `{ lines: [3, 4], say: 'Make room first.' }`, lights up some lines and says something about them. Nine lines of 42 letters fit, so that it also works on a phone.
- **`compare`** has two `sides`, each with a `name`, a `text` and up to three `parts`. The second arrives with a click. Add `verdict: 'yes'` and `'no'` if you have an opinion, or leave them out and let people vote.
- **Sliders** come with the scene. If a scene has `dials`, its slide gets the same slider, and so does the speaker's window: drag in either one and the other follows. The next click brings the scene's own values back.
- **`notes`** are what you read: one text for the slide, or one for each stop. They are also the clock of its [video](#for-agents-and-for-people-in-a-terminal).
- The tests check that the words fit, wide and tall, and that every scene and part exists.
- Open it from the catalogue, or open `dist/<project>/site/slides/<deck>.html` after a build. That one file can be sent to someone. It holds only that deck and its scenes, but **the notes are inside it too**. Fonts come from the web; offline, it uses the system's.

| Key | Does |
|---|---|
| → ↓ space, page down, or a click beside the parts | Next |
| ← ↑ page up, or a swipe | Back |
| Home, End | First and last slide |
| F | Full screen |
| P | Speaker view in a second window: notes, what comes next, a clock |
| T | Light or dark |
| M | Stops what goes on by itself, or starts it |

After a drag, the keys turn slides again. If you reach a slider with Tab, the arrows move it, and page up and page down, which is what clickers send, still turn slides.

Click a part to read about it. The address remembers the place: `#4.2` is the fourth slide, second stop. For a PDF, print the page and turn margins off: one page per stop, without notes.

## Around scenes of your own

Nabu draws, and leaves to others what a drawing is for. To put scenes in a program of your own, such as a site for teaching, a blog or a game, there are three ways:

- **The player**, for a scene or slides in any page: [how](packages/player/README.md).
- **The library**, to make pages, sheets or slides around scenes: `npm run library` writes a package with types. It can also draw one part alone, or a scene with other names on its parts, as a question needs. [What it offers](packages/engine/src/public.ts) is a promise.
- **The server**, to check scenes, find places, keep versions and make video: [the API](docs/agents.md).

## Letting people click

In the player, every part, arrow and group can be chosen with a mouse, a finger or the keyboard. The rest fades and a line under the film explains the choice. Escape lets go. Pictures and video are not affected.

- Give every step a short `name`. It becomes a button.
- Add `about` to a part, arrow or group to say something better than the default, which is the pack's note for that part, or the two ends of an arrow.
- A page can listen, for example to ask a question. The player itself keeps no record:

```js
el.addEventListener('choose', e => console.log(e.detail)); // { id: 'sun', what: 'part', name: 'Sun', about: '…', step: 1, stepName: 'Sun' }
el.addEventListener('step', e => console.log(e.detail));   // { step: 2, name: 'Up' }
el.addEventListener('turn', e => console.log(e.detail));   // { value: 'T', to: 2.5, step: 2, stepName: 'Shares' }
```

`id` is `null` when the viewer lets go.

## Starting a project

Make a folder with a `project.json` and a `scenes/` folder, anywhere:

```json
{ "title": "How it works", "pack": "clean", "lang": "en", "words": { "play": "Play" } }
```

`pack` is a name from `packs/`, in your folder or in Nabu, or a path from the project that starts with a dot. After it go the kits and the sets of figures, with commas: `clean,software,maths`. `words` translates the player's words (`WORDS` in `packages/engine/src/player.ts` lists them) and is optional.

A scene in JSON is checked against the format when it is loaded. `nabu schema <style> scene` prints that. A scene in TypeScript gets its types from its pack: `import { defineScene } from 'nabu/packs/clean/src/types.ts'`. Imports from `nabu/` work in any folder, with nothing installed there.

## Making a kit or a style

[The design system](design/pages/README.md) says how to draw a part, choose a colour and check a kit. `npm run design` makes it whole, with its pictures.

Copy `packs/clean` to `packs/<name>` in your own folder. It takes what it needs from `nabu/engine/`. A pack has:

- `pack.json`: title, the name of its global, and its fonts. `npm run fonts -- <folder of the pack>` brings those into its `fonts` folder.
- `tokens.json`: colours for both themes, fonts, lines and motion. `TOKENS` in `packages/engine/src/style.ts` lists the ones the engine needs.
- `src/kit.js`: exports `kit`, whose `style` follows the contract in `packages/engine/src/style.ts`. It says how to draw a part, an arrow, a boundary and maths (`board`), how big a part is, how wide the letters of equations are, and how the floor maps to the page.
- `src/pieces.json` and `src/kit.css`: anything extra for the catalogue.

Add a project that uses it and run `node bin/nabu.js test`. The same checks apply to every pack, and they also make sure that the engine knows nothing about yours. Tests of your own go in `packs/<name>/test/`.
