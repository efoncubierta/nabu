# Put scenes in a web page

1. Save them in a project: `nabu project water -style clean`, then `nabu save water *.json`. From a project in TypeScript, `node bin/nabu.js json` writes the JSON first.
2. `nabu export water material` makes a folder. `nabu view water` shows it.
3. Copy the folder to your site, and use [the elements](../../packages/player/README.md).

Speaker's notes stay out unless you add `-notes`. Anybody with the files can read what is in them.

In the middle of a text, give the scene `controls="few"`: it then has its steps, its sliders and nothing to play. To write the text with Nabu too, see [write an article](write-an-article.md).

**It worked if** the scene plays, and its picture is there with JavaScript turned off.
