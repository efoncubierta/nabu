# 0027: Decks that can stand in front of a room

**Accepted**, 30 December 2026. Built. [The design](../designs/better-decks.md) has the whole of it.

**Why.** A deck had words and small scenes, one cut after another. It explained, but nobody would have chosen it for a talk.

**Decision.**

- **A scene can fill its slide.** The camera looks at all the steps that are shown, so nothing jumps, and the words of a step go to a band at the foot. Letters that nobody could read from the back are a problem, and the checker says so.
- **Slides for a number, a quote, two to four cards and a picture.** The engine makes them from what a style already has, so an old style gets them without a change. A style can draw its own.
- **Slides change into each other**: `carry`, `fade`, `push` or `zoom`. For `carry`, every picture says what is in it: each thing with its id, what it looks like and its place. What two slides have in common moves, and the rest fades. A change is a function of two pictures and a moment, so a page and a film can show the same.
- **Pictures are kept once in the deck**, and written out in the file. The command and the MCP server over stdio read them from the folder of the deck, and nowhere else. Every picture is written anew, so where a photo was taken is not passed on.
- **Over MCP a picture is read as a mark**, which says in which saved deck and revision it is, and which one. So a deck can go back to an old revision, be checked, or be saved as another one, and every picture is still the one that was read. A mark that leads nowhere is refused.
- **A deck holds at most 6,000,000 letters of pictures**, some 4.5 MB, and not the 12 MB of the first idea: a request to the server can have 8 MB.

**What it leaves out.** A change between slides in a film: that comes with the talk as a video. Slides that somebody can arrange by hand. A picture together with points or with a part on the same slide.
