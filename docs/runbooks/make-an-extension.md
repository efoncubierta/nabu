# Make an extension

For a kind of document, a kind of files, or a rule that Nabu doesn't have, without changing Nabu. If all you want is a kit, [install it](make-a-kit.md): an extension is for whoever runs the server. [Decision 0015](../decisions/0015-engine-and-workspaces.md) says why it works like this.

`extensions/example` is a whole one, and the tests run it. Copy it.

## The folder

| File | |
|---|---|
| `extension.json` | What it is and what it brings |
| `extension.js` | Its code. Not needed if there are only kits, styles and figures |
| `kits/*.json`, `packs/<style>/`, `figures/<set>/` | Kits, styles and [sets of figures](make-a-figure.md) |
| `kinds/<kind>.json` | The format of a kind of document, in JSON Schema. Nabu checks it, so your code only gets documents that follow it |
| `kinds/<kind>.md`, `kinds/<kind>.example.json` | How to write one, for people and agents |

`extension.json` has `nabu: 3`, `id`, `title`, `about` and `version`, and if they apply `by`, `licence`, `home` and:

- `checks`: the kinds of document it has rules for, besides its own, such as `["scene"]`.
- `kinds`: `id`, `title`, `about`. `uses` says where the ids of other documents are, such as `/words/*/scene`: Nabu sends those along, and doesn't let them be removed. `"with": ["style"]` also gives the style, ready to draw.
- `exports`: `id`, `title`, `about`, and `of`, the kinds it is made from. `"with": ["material"]` also gives the files that Nabu makes for a web page: scenes, pictures and style. `style` is possible here too.
- `replaces`: what it takes the place of, such as `["export/video"]`.

A document of your kind says so: `"kind": "glossary"`. Nabu's own number for the format, `nabu`, is not for it: if yours may change one day, give it a number of its own. From the format, Nabu understands `$ref`, `type`, `const`, `enum`, `anyOf`, `properties`, `required`, `additionalProperties`, `items`, `minItems` and `maxItems`. Check the rest yourself.

## The code

A module that gives one or two functions. They can be `async`.

| Function | Gets | Gives |
|---|---|---|
| `check` | `kind`, `id`, `content`, `documents` by id, `style` (`name`, `kit`) | A list of problems: each has `code`, `path` (a JSON Pointer) and `message` |
| `make` | `export`, `request`, `documents` (first the one asked for, then what it uses), `material`, `style` | A list of files: each has `path` and `data`, a text or a `Uint8Array` |

Both also get `options` (from the settings) and `project` (`id`, `title`, `style`, `lang`). The files in `material` are `path` and `data`, always a `Uint8Array`.

- **It runs in a closed page of a browser**: there is no network, no disk and no Node. What needs those is for the program that uses Nabu.
- **It can import** its own files, `nabu`, `nabu/player.css` and `nabu/slides.css`. `nabu` is [the library](../decisions/0012-what-others-use.md) of the server it runs in, so they never differ. A `.css`, `.html`, `.svg`, `.txt` or `.md` gives its text. To use anything else, or TypeScript with packages, build it into one `extension.js` first and leave `nabu` out of it.
- A problem with the code `shape` means that a document of your kind can't be kept. Any other is saved and told, with the name of your extension in front.
- To refuse an export, throw an error with a sentence that helps.
- There are 10 seconds for a check and 10 minutes for an export, and 100 MB for its files. Opening the page isn't counted, but what the code does while it loads has as long as a check.
- If your code fails, the request fails and names you.
- **Remember nothing.** Each workspace has a page of its own, and Nabu closes it when it wants to.

## The settings

A file, given to the server with `-config` or `NABU_CONFIG`:

```json
{ "extensions": [{ "from": "extensions/example", "options": { "most": 6 } }] }
```

`from` is a folder, from where the file is, or the address of a `.tar.gz` with that folder in it:

```json
{ "extensions": [{ "from": "https://example.com/house-rules-2.0.0.tar.gz", "version": "2.0.0", "sha256": "…" }] }
```

**Read the code before you write its checksum down**: `shasum -a 256 <file>` gives it. Then get what the file lists. It goes to `.extensions`, beside the file:

```bash
nabu-server -config nabu.json -fetch
```

A server never fetches by itself, and doesn't start if one is missing. The rules run in the order of the list. To see it work:

```bash
NABU_CONFIG=nabu.json nabu extensions
```

If a server for this folder was already running, the new settings wait until it stops, after ten minutes without work. A change in `extension.js` is seen at once.

**It worked if** `nabu extensions` lists it, `nabu style clean -for <kind>` shows your guide, and `nabu check` tells the problems of your rules.

## From version 3

Write `"nabu": 4`. If your code reads boards: `alt` and `tall` can be missing, because a board with a `figure` says itself and finds its place. That is a new kind of item, without `name` or `about`. Its set has to be in the name of the style, such as `clean,maths`, and the `style` that your code gets has the figures of its sets. An `equation` can have `on`, and then its place can be sums, which are texts. Nothing else changed.

## From version 2

Write `"nabu": 4`, and read the part above too. If your code reads the shapes of a kit, look at what it does with them: `turn` can be the name of a value, a text, where it was a number, and it can be on any shape, with `about`. `repeat` draws a shape several times. A part says what it takes in `takes`. If your code reads boards, there is a new kind of item, `part`, which may have no `on`. Nothing else changed.

## From version 1

Version 1 had a service instead of code. `/check` and `/export` are now `check` and `make`, and give a list without anything around it. A hook after `check` is `checks` and the same function. There are no other hooks: what happens before and after belongs to the program that asks Nabu.
