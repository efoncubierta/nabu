# Nabu

**Write an idea once, as a few words and drawings. Get its slides, its video, an article, or a drawing that moves in any page.**

![A talk about how far the Moon is: the title, the Earth, and the Moon at its real distance](docs/pictures/moon.gif)

```bash
nabu make video talk.json
```

For whoever explains something: in a talk, a video, a blog, a manual, a site for learning or a product. What you would say at each slide is written beside it, and says how long the slide lasts. The drawings move, and one slide turns into the next. The same file is wide for a screen and tall for a phone, light or dark.

> **Not released yet.** The lines below will work when 0.1 is out. Until then, [build it](docs/runbooks/work-on-nabu.md).

## Install

On a Mac or on Linux, in a terminal:

```bash
curl -fsSL https://github.com/efoncubierta/nabu/releases/latest/download/install.sh | sh
```

It puts two programs in `~/.local/bin`, and needs no password. Nabu draws with the browser you have, Chrome, Edge, Brave or Chromium, and makes videos with ffmpeg. If one is missing, it says how to get it. On Windows, use it inside WSL.

## Your first talk

```bash
nabu new my-talk
cd my-talk
nabu make video talk.json
```

That is a talk of four slides, and its video is beside it a minute later. Open `talk.json`, change the words, and make it again. A whole talk can be as short as this:

```json
{
  "nabu": 1, "id": "talk", "title": "Tea", "change": "carry",
  "slides": [
    { "layout": "title", "title": "Good tea\nis waiting.", "part": "cup", "fill": true, "notes": "Good tea is mostly waiting." },
    { "layout": "statement", "title": "Leaves, water\nand time.", "part": "clock", "fill": true, "notes": "It takes leaves and hot water. The rest is time." }
  ]
}
```

| To get | Write |
|---|---|
| Slides to show, in one file that opens anywhere | `nabu make slides talk.json` |
| A video for a phone, with what you say written below | `nabu make video talk.json -tall -subtitles picture` |
| A video with your voice: `1.mp3`, `2.mp3` and so on in a folder | `nabu make video talk.json -sounds voice` |
| Every slide on one picture, to look at | `nabu render talk.json -all` |
| What is wrong, if something is | `nabu check talk.json` |
| The drawings there are | `nabu style clean,everyday` |

## Go on

- [Make slides](docs/runbooks/make-slides.md): every layout, the speaker's window and the keys.
- [Write an article](docs/runbooks/write-an-article.md) and get a page, the slides, the video and a picture to share with one command. [How far is the Moon?](examples/how-far-is-the-moon) is one.
- [Use the commands](docs/runbooks/use-the-commands.md), let an agent use them, or put drawings in a site or a program of your own.
- [Draw with numbers](docs/runbooks/draw-a-board.md): curves, 3D, and things that people can move.
- [Make a kit](docs/runbooks/make-a-kit.md) with drawings and colours of your own.
- [Everything else](docs/runbooks/README.md), [how it is put together](docs/architecture.md) and [why](docs/decisions/README.md).

Nabu was the Mesopotamian god of scribes. The licence is [Apache 2.0](LICENSE), and the typefaces have [their own](NOTICE).
