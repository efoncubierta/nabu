# Make or change a kit

**When:** somebody needs parts, colours or a background that no style has.

1. `nabu style clean -for kit` says how, with an example.
2. Write the kit, and look at it: `nabu check kit.json`, then `nabu render kit.json`, `-theme dark` and `-style sketchbook`. Would somebody who can't read recognise each part?
3. `nabu install kit.json`, and `-update` when you change it.
4. `nabu project <project> -style clean,<kit>` gives it to a project, at its last revision. `<kit>@2` goes back to an old one. More kits go after it, with commas.

**To share it**, put the file at an https address, with `by`, `licence` and `home` in it. Others run `nabu install <address>`. On GitHub, use the address of the raw file. Take colours only from the kit itself, or it can't go on other styles.

**Many parts?** Give the kit `sections`, and each part its `section`. `nabu render kit.json -step 2` draws only the second one. Colours of different sections may look alike, but a scene that mixes them gets a warning.

**One that comes with Nabu** is a file in `kits/`, named after its id. It needs no problems, every language and every style: `npm test` checks them.

**One more language**

1. `packages/engine/src/words.ts`: the code in `LANGS`, and the words of the player and the slides.
2. `packs/*/words.json`, and `words` in each file of `kits/`. The tests say what is missing.
3. Render a kit with `-lang`, and look for names that don't fit.

**It worked if** the parts are recognisable in both themes, and a scene has only one language in it.
