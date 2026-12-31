# Where things stand

**31 December 2026.** Short on purpose. Change it when it stops being true, and leave the reasons to `decisions`.

## Built

- **The engine**: scenes, maths boards, 3D, slides, video; wide and tall, light and dark; a checker, and places found automatically.
- **Videos that are heard**: a sound for each step, which then lasts as long, and what moves goes with the words. [Why and how](decisions/0033-a-video-that-is-heard.md). In every video the drawing [fills the frame](decisions/0034-a-video-fills-its-frame.md), with its words above it. And a board can be [arranged anew when tall](decisions/0035-a-drawing-of-its-own-when-tall.md), so that it fills a phone.
- **Frames that hug the drawing**, for a kit that says `"frame": "fit"`: a small drawing grows as far as its words allow, and the paper left over goes. [Why and how](decisions/0042-a-frame-that-hugs-its-drawing.md).
- **Motions**: a step of a scene or a board, and a slide, can have things fade, slide, grow or be drawn, and each style does it in its own way. [Why](decisions/0018-motions.md), and [how boards and slides do it](decisions/0020-motions-on-boards-and-slides.md).
- **One API**, with a command and an MCP server on top. A request can bring everything it needs, so nothing has to be saved.
- **Workspaces**: projects and kits with their versions, in SQLite or PostgreSQL. Each one is a closed room, and all of them can be turned off. [How](runbooks/run-a-server.md#for-a-program-around-nabu).
- **Versions of the format**: every document says which one it is written in, and an old one is brought up to date when it is read. [Why](decisions/0019-versions-of-the-format.md).
- **Finished files** go to a folder, or to a bucket of S3, Google or Azure, which several servers can share. [How](runbooks/finished-files.md).
- **The catalogue**: `nabu catalogue` opens a page to look at every workspace, with its projects, kits and styles. It only reads. [How](runbooks/run-a-server.md#look-at-what-is-in-it).
- **Values that go on by themselves**: a day that goes round, a clock, things given out one by one. A viewer can always stop them, they start for nobody who asked for less motion, and the check refuses what would flash or jump. See `projects/hands-on` and [0032](decisions/0032-values-that-go-on.md).
- **Boards a viewer can move**: a slider can take hold of a dot or the tip of a line in the picture, for a point on a number line or a hand that turns, with the mouse, a finger or the keys. See `projects/hands-on`. A slider can also be a switch with two states, or quiet: then its number is neither written nor spoken.
- **Parts on a board**: a drawing of the style or a kit, which can follow a value: a hand that turns, or counters that grow in number. Everyday has the face of a clock, its two hands and a ten frame. [Why](decisions/0022-values-drive-parts.md).
- **Figures**: an item that says what it is and gives its values, and draws and describes itself. They come in sets that a project asks for after its style, such as `clean,maths,science`. `fraction`, `clock`, `number-line`, `groups` and `solid-shape` are in the set `maths`. `circuit`, `light`, `day`, `heat`, `globe` and `seasons` are in `science`: small models, whose results are worked out. They can colour each part or row, cut a line or a square in a step, and write the sum below: [what they show since](decisions/0036-richer-figures.md). [What a figure is](decisions/0026-figures.md), [why sets](decisions/0029-sets-of-figures.md), [which models, and what they leave out](decisions/0030-models-of-how-things-work.md), [what the ones of maths take, say and refuse](decisions/0031-clocks-lines-and-groups.md), and [how to add one](runbooks/make-a-figure.md).
- **Solids in a space**, side by side, that fold and turn with a value. [Why](decisions/0023-flat-sides.md).
- **Photos on a board**, written out in the file, with whose they are below. Words and arrows can stand on them and are seen on any picture. [Why](decisions/0024-photos.md), and [how](decisions/0038-globes-solids-and-words-on-photos.md).
- **Balls in a space**, with a dark half and with land, places and ways on them, and figures in three dimensions: `solid-shape`, `globe` and `seasons`. [Why](decisions/0038-globes-solids-and-words-on-photos.md).
- **Choosing on a board**: items can be marked `choosable`, so that a page can ask which of some of them a viewer picks.
- **Decks for a room**: scenes that fill the slide, slides for a number, a quote, cards and a picture with marks, a few words and a part that [fill the slide](decisions/0039-slides-that-fill.md), and four ways to go from one slide to the next. See `projects/why-caches-lie`. [Why](decisions/0027-better-decks.md).
- **A talk as a video**, with one command: `nabu make video talk.json`. Its notes say how long each stop lasts, or its sounds do, and the notes can be its subtitles. Wide and tall. See `examples/how-far-is-the-moon`. [Why and how](decisions/0037-a-talk-is-a-video.md).
- **One idea in every form**, with one command: `nabu make all article.md` makes a page to read with its drawings, and the slides, the video wide and tall, and the picture to share of its talk. The article is Markdown. See `examples/how-far-is-the-moon`. [Why and how](decisions/0040-one-idea-in-every-form.md), and [how to write one](runbooks/write-an-article.md).
- **A first release, ready to be published**: one line installs it, `nabu new` gives a talk to begin with, and what is missing is said at once with how to get it. [What it is](decisions/0041-the-first-release.md).
- **The player**, to show materials in any web page.
- **Two styles**: Clean, which the kits and the examples start from, and Sketchbook, a pencil.
- **Kits to install**: `nabu install` takes one from a file or an address, and a project can put several on a style. Everyday, Software, Business, Home energy and Euros come with Nabu, 81 drawings in six languages. A clock face and money have [numbers inside](decisions/0025-numbers-in-a-part.md), as lines. A kit can also bring [backgrounds](decisions/0016-backgrounds.md).
- **Extensions**: a server can have more kits, styles, sets of figures, kinds of document, exports and rules, from anybody, without changing Nabu. Their code runs inside it, in a closed page. [How](runbooks/make-an-extension.md).
- **A library**, for programs that put scenes in pages of their own: `npm run library`. Not published.
- **A design system for kits and styles**, drawn by Nabu with its own kits: [design](../design/README.md).
- **The image and the chart**, not published.

## Next

[The plan](plan.md) has five steps. The first three are built: better decks, a talk as a video, and one idea taken all the way. The fourth, the first release, is prepared: `npm run release` makes and checks it, and [what is left](runbooks/release.md) is the owner's. Then comes a website.

1. **The first release**, which waits for what the owner decides, below.
2. **What real work asks for.** Scenes made in other repositories show what is missing. A part that any style could use comes here.

## Known, and not done

- The words in five languages were written by a model. Native speakers have to read them before a release: `npm run languages` makes a page for each one.
- Nobody outside has installed Nabu yet. It was tried in clean containers of Debian and Ubuntu, and on one Mac. WSL was not tried.
- Dragging with a finger has not been tried on a real phone or tablet. Tapping, the mouse and the keyboard have, and so have touch events sent by Chrome's tools to a handle in the picture.
- In the dark theme of Clean, thin details on a filled shape are pale on a light colour. They can be seen, but only just.
- A kit that somebody installed or changed hides a newer one from an extension, until `nabu install <kit> -update`.
- An export of an extension has no options of its own in a request, only in the settings.
- No extension has been fetched from a real address yet, only in the tests.
- `extraEnv` in the chart has not been tried in a cluster, nor several servers together there.
- Buckets were tried on programs that act like the three clouds, and not on the clouds, nor with the identity of a machine.
- Nothing says that an installed kit has a newer version at its address.
- The two styles share only one arrow, so a scene that changes style may need others.
- A part that takes a value follows it on boards only. In a scene and on a slide it stays as it is at the end of its range.
- The design system doesn't show boards of maths or the layouts of a slide.
- What is drawn beside the words of a slide is there from the start.
- The video of a talk was tried with the voice of a computer, and not with that of a person. Nobody has yet seen one with a talk of their own.
- An article has no tables, no photos of its own and one arrangement of the page. It was tried with one text, written with it in mind.
- A video with sound was played in Chrome and in the player of macOS, and not on a phone. The sound is one channel, so music would lose its two sides.
- The format is still at 1, so bringing something up to date was only tried with a format 2 made up in the tests.
- An agent made a good kit from the design system alone. What it stumbled on is [put right](../evals/README.md), and has not been tried again.
- Your own pictures in a scene: not started.
- What goes on by itself was measured in Chrome with a slowed processor, and not on a phone or with a screen reader. The words of its button in five languages were not read by a native speaker.
- The page of the catalogue doesn't list the sets of figures. `nabu figures` does.
- A figure can be chosen by its pieces, and not as a whole. Where a slider goes further than a figure can, `min` stops the picture, and the number beside the slider goes on.
- The ends of a number line can't move, and it is always level. What is shared out in `groups` goes with a slider, and not with a finger on each thing.
- The words of the figures in five languages were written by a model until a person reads them.

## To be decided by the owner

- Where the programs, the player and the image are published.
