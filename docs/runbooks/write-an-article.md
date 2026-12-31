# Write an article, and get everything else with it

You need a project folder with some scenes and, for everything but the article, a deck. `examples/how-far-is-the-moon` is a whole one.

```markdown
---
title: How far is the Moon?
summary: Nearly everybody draws it too close.
lang: en
talk: decks/talk.json
address: https://example.org/moon
---

Take a pencil and draw the Earth. Most drawings look like this one.

![The sizes are right. The distance is not.](scenes/as-we-draw-it.json)

The Moon is 384,400 km away on average[^moon].

[^moon]: NASA, [Moon Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html).
```

- `title` can also be a first line with `#`. The rest at the top can be left out. `talk` is needed for `all`, and `address` is the folder where the page will be, so that its picture is seen where somebody shares it.
- **A drawing** has a line for itself. The words are its caption, and the file is beside the article. `scenes/row.json#2` starts at step 2. A deck can be there too, and is shown as slides.
- **Something for the reader to move**: a board with a slider, or with a `grab`. Ask for a guess first, and give the answer in the next step. Name the steps: the names are its buttons.
- There are `##` and `###`, lists, `>`, `**bold**`, `*italics*`, `` `code` ``, links and notes. HTML is written as it is.

```bash
nabu make article article.md -o page                  # only the page
nabu make card decks/talk.json -theme dark            # only the picture to share
nabu make all article.md -theme dark -subtitles picture -o moon
nabu make all article.md -sounds voice/ -subtitles file -o moon
```

`-theme` is for the videos and the card. The page follows whoever reads it. The options of the sound and the subtitles are those of [a talk as a video](../decisions/0037-a-talk-is-a-video.md).

To link to the rest from the text, use its names: `[slides](talk.html)`, `[a video](talk.mp4)`, `[for a phone](talk-tall.mp4)`.

**Look at it** with a double click on `index.html`. To publish it, put the folder on any web server.
