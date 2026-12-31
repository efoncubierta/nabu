# What Nabu is for, and the way to a first release

**30 December 2026.** Approved by the owner. `status.md` says where things stand; this says where they go.

> Nabu turns an idea into something people can see: a picture, an interactive explanation, slides or a video. You describe it once, by hand or with an AI agent, and it can wear any style.

**Who comes first**: people who explain things, in an article, a talk, a manual or a video, often with an agent that does the drawing.

**What it is not.** Nabu does not take the place of FFmpeg or of a browser that is driven by a program. It uses both, so that nobody has to put them together. It is not a page builder, a course or a place to keep people's work.

## What goes in the core

One question decides: *would somebody who makes a talk, a manual or a video want it?*

| | Where |
|---|---|
| Drawing, movement, 2D and 3D, slides, video, styles, kits, sliders | The core |
| A drawing that knows its values, so that it can be right by itself | The core has the ability |
| Fractions, clocks, number lines and others of the kind | A set for maths that one installs |
| What only one program needs | An [extension](runbooks/make-an-extension.md) of its own |

## Five steps

1. **Better decks.** Slides that look made by somebody: a change from one to the next, scenes that fill the screen, photos and screenshots, more layouts. [The design](designs/better-decks.md).
2. **A talk becomes a video**, with one command. Each stop lasts what it takes to read or to say its notes. Built: [the design](designs/a-talk-as-a-video.md) and [the decision](decisions/0037-a-talk-is-a-video.md).
3. **One idea, taken all the way**: an article with its slides, its short video and its interactive version, all from the same files. What is hard there is put right here. Built: [the design](designs/one-idea.md) and [the decision](decisions/0040-one-idea-in-every-form.md).
4. **The first release, 0.1**: installed with one line, a short README, and its six languages read by people who speak them. Prepared: [the design](designs/first-release.md) and [the decision](decisions/0041-the-first-release.md). What is left is the owner's.
5. **Its documentation on GitHub**, with that idea as the main example. A website of its own can come later.

Each step ends with something that can be used. Publishing anything waits for a clear yes from the owner. The name stays Nabu, and GitHub is its home for now: decided on 31 December 2026.
