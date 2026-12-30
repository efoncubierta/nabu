# How Nabu is put together

This is about the engine. For the server, the command and how things are shown, see [the decisions](decisions/README.md).

There are three layers, with an optional one between the last two, and each may only know about the ones above it. Tests check that.

| Layer | What it holds | Knows about |
|---|---|---|
| Engine | Scene model, steps, timing, camera, arrow routing, layout checker, player, image and video export | Nothing below it |
| Style pack | Palette and type, how a part is drawn and how big it is, how the floor is projected, how arrows look, the catalogue of parts, brand and slides | The engine |
| Kit | More parts and colours, as data. Optional, and there can be several | Nothing. It names the pack it was made with, and goes on any |
| Set of figures | Drawings that know their values, as code. Optional, and there can be several | The engine. No style, no other set |
| Extension | What one server has besides: kinds of document, exports, rules, kits, packs and sets of figures. Its code runs in a closed page of its own | What `internal/extend` gives it, and the library. Nothing knows about it |
| Project | Scenes, and which pack, kits and sets they use | The engine, one pack, its kits and its sets |

The contract between the first two is `packages/engine/src/style.ts`. Packs and projects can live in any folder. `nabu test` runs the same checks on every pack, and fails if the engine names one of its parts, arrows or roles.

**What belongs to the style.** Drawing with a second, very different pack showed that four habits belonged to the style, and they moved to the contract: how a part arrives, what a quarter turn does to its size, how far a label sits from an arrow, and the line that joins a note to its part. It also showed that SVG export could only mix colours with black.

**Still fixed in the engine:** the two frame sizes (1280 by 720, and 720 by 960), the text sizes in a scene, the caption at the top left and the legend at the bottom. Two themes, light and dark. Change these when a real project needs it.

**Two kinds of scene, one player.** A diagram (`scene.ts`) has parts on a floor and lays out its own arrows. A board (`board.ts`) has maths at fixed places, tied to named values by sums. Sums are text (`maths.ts` reads them) so that a board stays plain data and can't run code. Named values are also what a viewer can move. A figure becomes items before any of that (`packages/engine/src/figures`), so nothing below it knows about figures.

**The engine has no figure of its own.** They come in sets, from `figures/`, and a name after the style asks for one, as for a kit: `clean,maths`. That one name reaches everything: a project, the command, the server, slides, materials and exports. `dress` puts the sets on a style, and from then on whoever has the style has the figures. See `docs/decisions/0029-sets-of-figures.md`.

**Slides are films.** A slide of words becomes the same kind of film a scene is, so the runner (`slides.ts`) knows only films and the steps to stop at. It has no address bar, windows or themes: the page around it (`apps/site/src/talk.js`) adds those. Another site can use the runner inside its own pages.

**3D is drawn by the engine, as SVG.** It works in every style, in slides, print and video at once, stays sharp, repeats exactly, and adds nothing to a slide file. Something like Three.js is still an option for what this can't do well: textures, light, or thousands of objects.

**The exporter paints on the CPU.** Painting on the GPU changes edges slightly from run to run, and every export has to be repeatable.

**Others use a short list.** A program that puts scenes in its own pages imports `packages/engine/src/public.ts` and nothing else of the engine. `npm run library` makes it a package. Tests hold both. See `docs/decisions/0012-what-others-use.md`.

**The engine keeps nothing.** In the server it gets complete requests: a style, its kits as data, the scene and what it uses. Workspaces are a layer on top that turns names into such a request (`internal/server/workspaces.go` is the only way to the store). A test holds that the engine doesn't know them. See `docs/decisions/0015-engine-and-workspaces.md`.

## Room for interaction

A viewer can choose any part, arrow or group, move values, turn a space and jump to any step by name. Another program can build questions on top of this. The foundations:

- **A frame stays a pure function**, of the scene, the time and the viewer (`Viewer`, what is chosen, and the values that were moved). Same inputs, same picture. This keeps video, stills and tests working.
- **Steps have names**, unique within a scene. A player reports them. A page can go to one from code.
- **Everything that can be chosen carries its id in the drawing**, as `data-id` on a button that works from the keyboard and has a name for screen readers. Notes can't be chosen.
- **The engine reports, the platform decides.** The player sends three events that bubble: `choose`, `step` and `turn`. Progress and learners belong to the platform. The engine never stores anything about a person.
- **Every interactive scene still has a plain version** for stills, video and print. A frame drawn without a viewer carries no ids or buttons; a test checks it.

Until then: scenes stay pure data, and nothing about a brand or a post goes into the engine. Private material lives in its own repository and never in this one.

## Not there yet

- **The commands without the TypeScript source.** `npm run library` makes the engine, the styles and the kits into a package that can be installed. `bin/nabu.js` still needs a checkout, because Node doesn't run TypeScript inside `node_modules`.
- **Fonts without the web, in the old catalogue.** The server and materials use the ones in the style. The catalogue pages and the older commands still load them from Google.
- **Pages** that mix text and scenes, and video with sound.
