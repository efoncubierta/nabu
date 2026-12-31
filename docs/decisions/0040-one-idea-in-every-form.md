# 0040: An article in Markdown, and one command for every form of an idea

**Accepted**, 31 December 2026. Built. [The design](../designs/one-idea.md) says why it is wanted.

**Decision.**

- **Three exports more**: `article`, `card` and `all`. `all` is the article with the slides, the two videos and the card of its talk. The commands are `nabu make all article.md` for files, and `nabu export <project> all -article article.md` for what is saved.
- **An article is not a kind of document.** It is a text that comes with the request, and Nabu doesn't keep it. Texts have good places to live already, and Nabu is [not a page builder](../plan.md).
- **A small part of Markdown**, read by a package of our own, `internal/article`, with nothing from outside: headings, paragraphs, lists, quotes, code, bold, italics, links and notes. What it doesn't know is written as it is. What is surely a mistake, such as a note that nobody uses, is refused with its line.
- **An article names files, and Nabu finds the documents by their id.** So the same text works beside the files and with a saved project.
- **All of it is checked before any of it is made**, because the videos take minutes.
- **The card is drawn, not cut** from the video: the same slide at the proportions of a card.
- **`address` is optional.** Where a page is shared, the picture needs a whole address, and Nabu can't know it. Without it the page has no picture to share, and the card is a file.

**What was hard, and what changed for it.**

| Hard | Now |
|---|---|
| A drawing in a text had a video player below it: play, a clock, a bar and a hint, also with a single step | `controls="few"` on `<nabu-scene>`: the steps by name, the sliders, and what somebody chose. The article uses it, and any page can |
| The words and the drawings had no common place. One wrote HTML by hand around a material | The article |
| Two videos of one deck had the same name | The tall one ends in `-tall` when both are made |
| The title and the end of a talk looked like a form | [0039](0039-slides-that-fill.md) |
| Thirty very small Earths were all outline | 0039 too |
| A material opens only from a web server, because a browser lets no page on a disk read other files. The slides did open with a double click, and the article didn't | The page of an article has inside what the player reads, in a `<script data-nabu-files>`, and the player looks there first. It costs some 230 KB in the page |
| The first slide had no use outside the talk | It is the head of the article, and the card |

**What else was thought of.** *An article as a deck with long text*: writing prose in JSON is unpleasant, and nobody would. *A library for Markdown*: a good one brings HTML and options that have to be closed again. This one is 300 lines with its tests beside it. *Four commands in a script*: then everybody writes the script, and the names between them break.

**What it can't do.** No tables, no lists inside lists, and no photos in the text yet: a photo can go in a board. The links from the page to the slides and the videos are written by hand, with their names, and lead nowhere if only `article` is made. There is one look for the page: the colours and the letters are those of the style, and the arrangement is ours.

**If it is wrong**, the three exports can go without touching a document that somebody saved.
