# Make an extension

For a kind of document, a kind of files, or a rule that Nabu doesn't have, without changing Nabu. If all you want is a kit, [install it](make-a-kit.md): an extension is for whoever runs the server. [Decision 0014](../decisions/0014-extensions.md) says why it works like this.

`extensions/example` is a whole one, and the tests run it. Copy it.

## The folder

| File | |
|---|---|
| `extension.json` | What it is and what it brings |
| `kits/*.json`, `packs/<style>/` | Kits and styles |
| `kinds/<kind>.json` | The format of a kind of document, in JSON Schema. Nabu checks it, so your service only gets documents that follow it |
| `kinds/<kind>.md`, `kinds/<kind>.example.json` | How to write one, for people and agents |

`extension.json` has `nabu: 1`, `id`, `title`, `about` and `version`, and if they apply `by`, `licence`, `home` and:

- `service`: where your program answers. Not needed if there are only kits and styles.
- `hooks`: `{ "when": "before", "on": "save", "kinds": ["scene"] }`. `when` is before or after; `on` is check, save, render, export or remove. Without `kinds` it is for all of them.
- `kinds`: `id`, `title`, `about`. `uses` says where the ids of other documents are, such as `/words/*/scene`: Nabu sends those along, and doesn't let them be removed. `"with": ["style"]` also sends the style, as a script.
- `exports`: `id`, `title`, `about`, and `of`, the kinds it is made from. `"with": ["material"]` also sends the files that Nabu makes for a web page: scenes, pictures and style.
- `replaces`: what it takes the place of, such as `["export/video"]`.

A document of your kind says so: `"kind": "glossary"`. From the format, Nabu understands `$ref`, `type`, `const`, `enum`, `anyOf`, `properties`, `required`, `additionalProperties`, `items`, `minItems` and `maxItems`. Check the rest yourself.

## The service

Any language. It gets a `POST` with JSON and answers `200` with JSON. Every message has `nabu`, `options` (from the settings) and `project` (`id`, `title`, `style`, `lang`).

| Address | Gets | Answers |
|---|---|---|
| `/hook` | `when`, `on`, `id`, `kind`, `revision`, `content`; for an export, `export` and `documents` | `{}`, or `refuse` with a sentence, or `content` (before save), or `problems` (after check) |
| `/check` | `id`, `kind`, `content`, `documents` by id, `style` (`name`, `script`) | `problems`: each has `code`, `path` (a JSON Pointer) and `message` |
| `/export` | `export`, `request`, `documents` (first the one asked for, then what it uses), `material` | `files`: each has `path` and `data` in base64. Or `error`, a sentence |

- A problem with the code `shape` means that the document can't be kept. Any other is saved and told.
- There are 10 seconds for a hook or a check, and 10 minutes for an export.
- If you don't answer, the request fails and names you. After a save, render, export or remove you are only told: once, and nobody waits.
- An answer with a field that Nabu doesn't know is a mistake, and fails.

## The settings

A file, given to the server with `-config` or `NABU_CONFIG`:

```json
{ "extensions": [{ "from": "extensions/example", "service": "http://127.0.0.1:4400", "secret_env": "HOUSE_RULES_SECRET", "options": { "most": 6 } }] }
```

`from` starts where the file is. `service` is only needed if it is not where the extension says. The secret is in the variable, never in the file, and arrives as `Authorization: Bearer …`. **Ask for it if your service can do any harm**: any web page open on the same computer can send a request to a local port, and a style is a script.

They run in the order of the list. To see it work, in two terminals:

```bash
node extensions/example/server.mjs
```

```bash
NABU_CONFIG=nabu.json nabu extensions
```

If a server for this folder was already running, the new settings wait until it stops, after ten minutes without work.

**It worked if** `nabu extensions` lists it, `nabu style clean -for <kind>` shows your guide, and with your service stopped the checks fail and name it.
