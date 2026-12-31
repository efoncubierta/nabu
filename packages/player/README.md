# The player

Shows materials in any web page. A material is a folder of plain files that `nabu export <project> material` makes. Put it on any web host; no Nabu server is needed to look at it.

```html
<script type="module" src="/materials/water/player.js"></script>

<nabu-scene src="/materials/water" scene="water/the-water-cycle">
  <img src="/materials/water/pictures/water/the-water-cycle.light.png" alt="The sun warms the sea…">
</nabu-scene>

<nabu-slides src="/materials/water" deck="where-rain-comes-from"></nabu-slides>
```

What is inside an element stays there until the scene is ready, and for good if it can't be shown. So people without JavaScript, feeds and search engines get the picture.

Every material has the player it was made with. One on a page is enough for several materials. `npm run player` writes it as a package to `dist/player`, with types; it is not on npm yet.

| Attribute | |
|---|---|
| `src` | The folder of the material |
| `scene` or `deck` | Which one |
| `step` | Of a scene: where it starts, from 1 |
| `controls` | Of a scene: `few` is for a drawing in the middle of a text. It has its steps by name, its sliders and what somebody chose, and no button to play and no time |
| `theme` | `light` or `dark`. Without it, the one of the viewer's computer |

## With your application

The elements tell what happens and do what you ask. What a click means is up to you, and nothing is recorded.

```js
const scene = document.querySelector('nabu-scene');
scene.addEventListener('choose', e => { if (e.detail.id === 'sun') scene.go(3); });
```

| Event | When | Detail |
|---|---|---|
| `ready`, `failed` | It can be used, or never will | `message` |
| `choose` | Somebody chose a part, or let go: then `id` is null | `id`, `what`, `name`, `about`, `step` |
| `step` | Another step came up | `step`, `name`; in slides `slide`, `stop` |
| `turn` | Somebody moved a value | `value`, `to` |

A scene has `step`, `steps`, `values`, `running`, `go(step)`, `play()`, `pause()`, `run()`, `halt()`, `choose(id)` and `turn(value, to)`. To start from a value of your own, call `turn` once it is `ready`: it reports `turn` too, and shows the sentence of the slider. `values` has every value that a viewer can move, as it is now. Read it when you need the answer: another step, playing and Escape bring the scene's own values back, and `turn` doesn't report that. Slides have `place`, `running`, `go(slide, stop)`, `next()`, `back()`, `run()` and `halt()`. `load(src)` gives the material itself, to list what it has.

Some scenes have a value that goes on by itself, such as a day that goes round. It starts when it comes into sight, and never by itself for whoever asked for less motion. `halt()` stops it, `run()` lets it go on, and `running` says if it does. To stop all of them on a page, `document.dispatchEvent(new Event('nabu:halt'))`: the button of each one does the same.

They are standard elements, so they work in React, Vue, Svelte or plain HTML. Importing the player on a server does nothing, and it does not fail.

## Good to know

- **Other sites.** To show a material from another domain, its host has to allow it (CORS), also for the fonts.
- **Trust.** The style of a material is a script and runs in your page. Only use materials you trust. For the rest, frame its own page: `index.html?scene=water/the-water-cycle`.
- **Content security policy.** The page needs `'unsafe-inline'` for styles, because the drawings carry theirs.
- **Versions.** A material says which format it has. The player refuses one that it can't read, and the fallback stays.
