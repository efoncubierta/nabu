# Decisions

One file for each decision that would be expensive to change, or that somebody will ask about again. Number, short name, and these parts: status and date, why it came up, what was decided, what was weighed, what follows from it.

A decision is never rewritten when it changes. The new one says which it replaces, and the old one gets a line that points to it.

| | Decision | Status |
|---|---|---|
| [0001](0001-three-layers.md) | Engine, style and project are separate layers | Accepted |
| [0002](0002-one-api.md) | Agents first, and one API behind every door | Accepted |
| [0003](0003-light-command.md) | A light command and a separate server | Accepted |
| [0004](0004-engine-in-chrome.md) | The server runs the engine in headless Chrome | Accepted |
| [0005](0005-making-and-viewing.md) | Making and viewing are separate; files join them | Accepted |
| [0006](0006-repositories.md) | One repository for Nabu, others for what uses it | Accepted |
| [0007](0007-tests.md) | Test what would hurt, and keep it quick | Accepted |
| [0008](0008-container.md) | One image with everything, and no network for the page | Accepted |
| [0009](0009-keeping.md) | Projects are kept in SQLite, or in PostgreSQL if there is one | Accepted |
| [0010](0010-places.md) | Nabu finds the places, and writes them down | Accepted |
| [0011](0011-kits-are-data.md) | A kit is data, and a project keeps the version it has | Accepted |
| [0012](0012-what-others-use.md) | What other programs may use | Accepted |
| [0013](0013-kits-to-install.md) | Kits are installed, and go together on any style | Accepted |
| [0014](0014-extensions.md) | Extensions, which add to the server and take part in its work | Replaced in part by 0015 |
| [0015](0015-engine-and-workspaces.md) | An engine that keeps nothing, and workspaces on top | Accepted, built |
| [0016](0016-backgrounds.md) | A background in a kit is paper | Accepted |
| [0017](0017-finished-files.md) | Finished files can be in a bucket, and saved work stays in the database | Accepted |
| [0018](0018-motions.md) | A step may say how things appear, and the style decides what it looks like | Accepted |
| [0019](0019-versions-of-the-format.md) | Every document says its format, and old ones are brought up to date when they are read | Accepted |
| [0020](0020-motions-on-boards-and-slides.md) | Boards and slides have the same four motions | Accepted |
| [0021](0021-the-licence.md) | Apache 2.0 | Accepted |
| [0022](0022-values-drive-parts.md) | A part of a kit may name a value, and its shapes follow it | Accepted |
| [0023](0023-flat-sides.md) | A solid is made of its flat sides | Accepted |
| [0024](0024-photos.md) | A photo can lie on a board | Accepted |
| [0025](0025-numbers-in-a-part.md) | A number inside a part is drawn as lines | Accepted |
| [0026](0026-figures.md) | A figure says what it is, and becomes items | Accepted |
| [0027](0027-better-decks.md) | Decks that can stand in front of a room | Accepted |
| [0028](0028-an-engine-of-our-own.md) | An engine of our own, and libraries for what is hard | Accepted |
| [0029](0029-sets-of-figures.md) | Figures come in sets that a project asks for | Accepted |
| [0030](0030-models-of-how-things-work.md) | The set `science` is made of small models, and each says what it leaves out | Accepted |
| [0031](0031-clocks-lines-and-groups.md) | Clocks, number lines and groups: what they take, say and refuse | Accepted |
| [0032](0032-values-that-go-on.md) | A value can go on by itself, and anybody can stop it | Accepted |
| [0033](0033-a-video-that-is-heard.md) | A video has a sound for each step, and the step lasts as long | Accepted |
| [0034](0034-a-video-fills-its-frame.md) | In a video, the drawing fills the frame | Accepted |
| [0035](0035-a-drawing-of-its-own-when-tall.md) | When tall, what stands on axes can have another place | Accepted |
| [0036](0036-richer-figures.md) | More that figures of maths can show | Accepted |
| [0037](0037-a-talk-is-a-video.md) | A deck becomes a video, and its notes are the clock | Accepted |
| [0038](0038-globes-solids-and-words-on-photos.md) | Globes, solids that turn, and words on a photo | Accepted |
| [0039](0039-slides-that-fill.md) | A few words and one drawing can fill a slide | Accepted |
| [0040](0040-one-idea-in-every-form.md) | An article in Markdown, and one command for every form of an idea | Accepted |
| [0041](0041-the-first-release.md) | Two programs, one line to install them, and a talk to begin with | Accepted |
| [0042](0042-a-frame-that-hugs-its-drawing.md) | A kit can have frames that hug what is drawn | Accepted |
