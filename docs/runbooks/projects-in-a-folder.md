# Keep projects in a folder

For whoever works in a checkout of Nabu, or keeps scenes as files in a repository of their own.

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

## Starting a project

Make a folder with a `project.json` and a `scenes/` folder, anywhere:

```json
{ "title": "How it works", "pack": "clean", "lang": "en", "words": { "play": "Play" } }
```

`pack` is a name from `packs/`, in your folder or in Nabu, or a path from the project that starts with a dot. After it go the kits and the sets of figures, with commas: `clean,software,maths`. `words` translates the player's words (`WORDS` in `packages/engine/src/player.ts` lists them) and is optional.

A scene in JSON is checked against the format when it is loaded. `nabu schema <style> scene` prints that. A scene in TypeScript gets its types from its pack: `import { defineScene } from 'nabu/packs/clean/src/types.ts'`. Imports from `nabu/` work in any folder, with nothing installed there.

## Adding a diagram

1. Copy a file in `projects/<project>/scenes/` and change the parts, arrows, steps and the portrait layout. It appears in the catalogue by itself.
2. Run `node bin/nabu.js test`. It lists every overlapping label and hidden arrowhead, by step.
3. Run `node bin/nabu.js image -project <project> -scene <folder>/<name>`. Add `-all` for every step, `-tall` for portrait, `-format svg` for a file with its fonts inside. It prints the alt text to paste into a post.

## Making a style

[The design system](../../design/pages/README.md) says how to draw a part, choose a colour and check a kit. `npm run design` makes it whole, with its pictures.

Copy `packs/clean` to `packs/<name>` in your own folder. It takes what it needs from `nabu/engine/`. A pack has:

- `pack.json`: title, the name of its global, and its fonts. `npm run fonts -- <folder of the pack>` brings those into its `fonts` folder.
- `tokens.json`: colours for both themes, fonts, lines and motion. `TOKENS` in `packages/engine/src/style.ts` lists the ones the engine needs.
- `src/kit.js`: exports `kit`, whose `style` follows the contract in `packages/engine/src/style.ts`. It says how to draw a part, an arrow, a boundary and maths (`board`), how big a part is, how wide the letters of equations are, and how the floor maps to the page.
- `src/pieces.json` and `src/kit.css`: anything extra for the catalogue.

Add a project that uses it and run `node bin/nabu.js test`. The same checks apply to every pack, and they also make sure that the engine knows nothing about yours. Tests of your own go in `packs/<name>/test/`.
