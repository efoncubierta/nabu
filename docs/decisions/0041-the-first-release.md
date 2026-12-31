# 0041: What the first release is, and how it reaches somebody

**Accepted**, 31 December 2026. Prepared, and nothing is published. [The design](../designs/first-release.md) says why it is wanted, and [the runbook](../runbooks/release.md) how it is made.

**Decision.**

- **Two programs in a file for each system**: Macs and Linux, arm64 and amd64. The one line of the README fetches them, checks their sum and puts them in `~/.local/bin`. It asks for no password.
- **The browser and ffmpeg are not inside.** They weigh ten times as much as Nabu, and whoever makes them has to keep them safe. Nabu finds Chrome, Chromium, Edge and Brave. If something is missing, `nabu new` says so, and so does a video before it starts: everything at once, each with the command for that system.
- **`nabu new <folder>` is the beginning**: a talk of four slides that is good to look at, with a drawing of three steps. It never writes over anything.
- **Versions are `0.x.y`** until the format, the commands and the API can be promised for years. `x` goes up when something that somebody wrote or runs may need a change, and `CHANGELOG.md` says which. `y` goes up for the rest. All the pieces have the same number. Documents have [a number of their own](0019-versions-of-the-format.md), and an old one always opens.
- **`npm run release` makes and checks, and publishes nothing.** It looks for what is private and what is large in every file and every older commit, and stops for a licence it doesn't know.
- **The player, the library and the image are not in 0.1.** Each one is a promise to other programs. Somebody who gives a talk needs none.

**What was hard, and what changed for it.** Tried in clean containers, from what would be published.

| Stumble | Now |
|---|---|
| A file outside a project got "say which style", and nothing on how | It says `-style clean`, or `nabu new` |
| "Google Chrome is not installed", with Edge or Brave there, or without a word on how to get it | They are found, and the message has the command |
| ffmpeg was missed only after the browser had been installed | Both at once, before any work |
| In a container the browser closed "unexpectedly" and kept its reason | The reason, and what to set |
| As root, a sentence about sandboxes | What to do |
| `nabu` alone gave forty lines and no beginning | The first line is `nabu new` |
| Chromium on Ubuntu is a snap, which can't read what other programs write | The message gives Google Chrome |

| The files of the release had the name of whoever made them, and Linux complained about each one | Neither |
| The first page's own example was wrong | A test checks what is written there |

**From nothing to the first film**, following only what the messages say, over a fast connection:

| | Time | Of that, the browser and ffmpeg |
|---|---|---|
| Ubuntu 24.04, arm64, in a container | 63 s | 45 s |
| Debian 13, arm64, in a container | 173 s | 130 s |
| Ubuntu 24.04, amd64, in a container that imitates that processor | 299 s | 236 s |
| A Mac with Apple silicon that had both | 44 s | |

Macs with Intel: it is built, and was not tried. A Linux with a screen, where the browser makes its own sandbox, was not tried either.

**What else was thought of.** *npm*: the name is taken, and whoever gives a talk has no Node. *Homebrew first*: it needs one more repository and serves only some. It can come later over the same files. *A browser fetched by Nabu*: one stumble less, 150 MB that nobody asked for, and its faults would be ours to follow. *An app with windows*: another project.

**What it can't do.** Windows works only through WSL, and that was not tried. The programs aren't signed, so macOS stops one that was downloaded with a browser instead of with the line.

**If it is wrong**, a release can be taken away, but not from whoever has it. The name is what costs most to change afterwards: it is in the commands, the documents, the variables and the tags of pages.

**The name stays**, as the owner decided on 31 December 2026. Nabu lives in GitHub for now, so it needs no address of its own, and it is for whoever makes presentations, videos, articles or materials for a site, not only for learning.
