A deck is a talk: slides that play a scene of the project one step at a time, or show words in one of the style's layouts.

- `{ "scene": "water/the-water-cycle" }` plays a scene. `from` and `to` choose its steps. The scene has to be saved in the same project first.
- `"nabu": 1` at the top is the version of the format. Write it, so that this still opens when the format changes.
- Layouts with words: `title`, `section`, `statement`, `points` (up to a few short ones, which arrive one at a time) and `close`. `part` draws one part of the style beside them.
- `change` on the deck says how one slide takes the place of another: `fade`, `push` or `zoom`. Without it there is only a cut. A slide can say its own. Use one in the whole talk, and another only where it means something.
- A scene with `"fill": true` gets as large as the slide allows, and what each step says goes to a band at the foot. It can have a `title` above it. A scene of few parts gains most: one that is already as wide as the slide does not get larger. If its letters would be too small to read from the back, checking says so: show fewer steps with `from` and `to`, or take the title out.
- `number` shows one large number, with what it means as its title. Write it with its sign and its unit. It counts up as it arrives. One in a talk is remembered, and five are not.
- `quote` shows what somebody said, as its title and without quotation marks, and `by` says who. Only quote what you can point to.
- `cards` shows two to four things side by side, each with a `name`, and a `text` and a `part` if they help. They arrive one at a time.
- `code` shows code, and then one mark at a time with what to say about it. `compare` puts two options side by side.
- A stop is a moment where the talk waits: every step of a scene, every point, every mark, every option. `notes` is one text for the slide, or a list with one for each stop.
- Let the scenes explain and the words frame them. One idea for each slide, and few words: the speaker says the rest.
- `title` is needed. `sign` is a short line at the foot of slides with words.
- Titles are short: about 25 letters a line. If one doesn't fit, `check` says how many do.
- The speaker reads the notes in the speaker view of a slides file, which has a button for it. They are only there if it is exported with notes.
- `motion` on a slide with words, code or options says how what arrives does it: `fade`, `slide`, `grow` or `draw`. On a slide where nothing arrives, its words do. Without one, points and options fade in. Use one kind in the whole talk, and few times. A slide that plays a scene has the motions of its steps.
