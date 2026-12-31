# Make slides

A deck is a file in a project's `decks/` folder. Start from `projects/how-it-works/decks/what-nabu-does.json`. For a talk of fifteen slides with a bit of everything, see `projects/why-caches-lie`.

- **A slide plays a scene or shows words.** `{ scene: 'one-description', from: 2, to: 3 }` plays those steps, one per click. `{ layout: 'title', title: '…', part: 'result' }` uses a layout: `title`, `section`, `statement`, `points`, `code`, `compare`, `number`, `quote`, `cards`, `picture` or `close`. Every style has them all, so a deck can change style if its parts exist there.
- **`fill: true`** on a `title`, `section`, `statement` or `close` makes the words large and lets the part go off the edge. `'foot'` is a horizon, and `'corner'` is something that leaves. `background` on the deck goes behind all the slides with words. [Why](../decisions/0039-slides-that-fill.md).
- **`code`** shows all the code first. Then each of its `marks`, such as `{ lines: [3, 4], say: 'Make room first.' }`, lights up some lines and says something about them. Nine lines of 42 letters fit, so that it also works on a phone.
- **`compare`** has two `sides`, each with a `name`, a `text` and up to three `parts`. The second arrives with a click. Add `verdict: 'yes'` and `'no'` if you have an opinion, or leave them out and let people vote.
- **Sliders** come with the scene. If a scene has `dials`, its slide gets the same slider, and so does the speaker's window: drag in either one and the other follows. The next click brings the scene's own values back.
- **`notes`** are what you read: one text for the slide, or one for each stop. They are also the clock of its [video](use-the-commands.md).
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
