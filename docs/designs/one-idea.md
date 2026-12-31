# One idea, taken all the way

**31 December 2026.** Step 3 of [the plan](../plan.md). `status.md` says what is built, and [0040](../decisions/0040-one-idea-in-every-form.md) what was decided.

**Why.** Somebody who explains something well needs it more than once: to be read, to be told in a room, to be watched on a phone, and as the picture that is seen where it is shared. Today that is four programs and four drawings of the same thing. When a number changes, one of them stays wrong.

```bash
nabu make all article.md     # the page, the slides, the video wide and tall, and the card
```

**It works if** the article is worth reading by itself, the reader moves something in it, and a change in one scene followed by the same command changes everything.

**It fails if** somebody has to arrange, cut or rename anything by hand, or if the page looks like a list of video players with text between them.

## What there is

| File | From |
|---|---|
| `index.html`, with `player.js`, `scenes/`, `pictures/` and `style/` | the article and the scenes it shows |
| `<deck>.html` | the deck, as slides in one file |
| `<deck>.mp4` and `<deck>-tall.mp4`, with a `.vtt` each if asked | the deck, with its notes as the clock |
| `<deck>-card.png`, 1200 by 630 | the first slide of the deck |

## The article

- **Markdown**, because that is what people write in, and every editor and agent knows it. The text stays the writer's. Nabu puts the drawings in and makes the page.
- **A drawing is a picture in Markdown**: `![What it shows](scenes/row.json)`. Any other program that opens the file shows where a drawing goes.
- **What it says of itself** is at the top: `title`, `summary`, `lang`, `talk` and `address`.
- **Notes** (`[^a]`) are for sources. An article that explains needs them, and they are the first thing that gets lost.
- **No HTML.** What looks like a tag is written as it is, so a text from anybody makes a page that runs nothing of theirs.

## The page

The head of it is the first slide of the talk without its words, and the title is real text over it. The column is as wide as is easy to read, and the drawings are wider. It follows the theme of the reader, wide and on a phone. Without JavaScript, each drawing is a picture.
