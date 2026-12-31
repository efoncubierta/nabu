# Use the commands

For people in a terminal, and for agents. [How agents reach it](../agents.md) has the tools and the API. To build the programs from the source, [work on Nabu](work-on-nabu.md).

```bash
nabu new my-talk                  # a talk to begin with
nabu styles                       # what there is to draw with
nabu style clean -for scene       # its parts, how to write a scene, and an example
nabu check scene.json             # what is wrong; -fix clears what small moves can clear
nabu render scene.json -all       # every step on one picture; -tall for phones, -format outline for words
nabu catalogue                    # look at the styles, the kits and what is saved, in a browser
nabu mcp                          # the same, as MCP tools
```

`nabu` is small and draws nothing itself. It asks a server, and starts one for the folder if there is none. The server needs Google Chrome. To share one, run `nabu serve` and set `NABU_URL` and `NABU_TOKEN` elsewhere.

For an MCP client, the command is `nabu` with the argument `mcp`, run in your project's folder.

Make files from it without saving anything, with kits of your own if you like:

```bash
nabu make video scene.json -style clean,garden -kit garden.json
```

A video can be heard: give a sound for each step, or for some, in MP3, WAV or Ogg. Each step lasts what it takes to say it, and what moves in it goes with the words. The voice is yours, or that of any program: Nabu makes none. [How it does it](../decisions/0033-a-video-that-is-heard.md).

```bash
nabu make video scene.json -style clean -sound 1=first.mp3 -sound 2=second.mp3 -tall
```

**A talk is a video too.** Write a deck with its notes, as you would for a room, and one command makes an MP4 of it. Each stop lasts as long as it takes to say its notes, or as long as its sound, and one slide takes the place of the next as it does live:

```bash
cd examples/how-far-is-the-moon                       # a talk of a minute and a half
nabu make video decks/talk.json                       # silent, with time to read
nabu make video decks/talk.json -theme dark -tall -subtitles picture
nabu render decks/talk.json -format outline           # its stops, with what to say at each one
nabu make video decks/talk.json -sounds voice/        # 1.mp3, 2.mp3 and so on, by stop
```

Without `-subtitles` nobody can read the notes. `-subtitles file` writes them in a `.vtt` beside the video. [Why it is so](../decisions/0037-a-talk-is-a-video.md).

Or save scenes in a project, and make files from it:

```bash
nabu project how -style clean
nabu save how scene.json          # every save is a revision; nabu patch changes a little
nabu export how material          # files that any web page can show, without a server
nabu view how
nabu export how video -of one-description
```

[The player](../../packages/player/README.md) puts a material in your own site, with two HTML elements. Projects are kept in SQLite, or in PostgreSQL if you have one. Finished files go to a folder or to [a bucket](finished-files.md). A program with many customers gives each one [a workspace](run-a-server.md#for-a-program-around-nabu), which the others can't see.

**Extensions** add to a server what Nabu doesn't have: kinds of document, exports, rules, kits and styles. Their code is JavaScript, and runs in a closed page inside Nabu: see [how to make one](make-an-extension.md).

**Kits** are parts, colours and backgrounds that go on a style, as data: nobody's code runs. Five come with Nabu, in six languages: Everyday, Software, Business, Home energy and Euros. Anybody can make one, and install one that somebody else made:

```bash
nabu kits                                          # the ones there are
nabu install my-kit.json                           # or an https address
nabu project shop -style clean,software,business   # a style, and the kits on it
```

[This runbook](make-a-kit.md) makes one.

**Figures** are drawings that know their values: a fraction that draws its parts, a clock whose hands go together, or a circuit whose bulbs shine as its cells and switches say. They say themselves to whoever can't see them. They come in sets, which go after a style like kits. Two come with Nabu: `maths`, with fractions, clocks, number lines and equal groups, and `science`, with circuits, light, day and night, and heat:

```bash
nabu figures                                       # the sets there are, and what is in each
nabu project school -style clean,everyday,maths    # a style, a kit and a set of figures
```

[This runbook](make-a-figure.md) adds a figure, or a set of your own.

**With Docker**, nobody needs Chrome or ffmpeg: `npm run image` builds the server with everything, and [this runbook](run-a-server.md) runs it with Docker, compose or Helm.

## Around scenes of your own

Nabu draws, and leaves to others what a drawing is for. To put scenes in a program of your own, such as a site for teaching, a blog or a game, there are three ways:

- **The player**, for a scene or slides in any page: [how](../../packages/player/README.md).
- **The library**, to make pages, sheets or slides around scenes: `npm run library` writes a package with types. It can also draw one part alone, or a scene with other names on its parts, as a question needs. [What it offers](../../packages/engine/src/public.ts) is a promise.
- **The server**, to check scenes, find places, keep versions and make video: [the API](../agents.md).
