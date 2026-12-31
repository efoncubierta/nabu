# 0034: In a video, the drawing fills the frame

**Accepted**, 31 December 2026. Built. It takes what [0027](0027-better-decks.md) does for a slide.

**Why.** A video had the picture of a page inside a frame. For a phone, that picture is 720 by 960 and the frame 720 by 1280, so a quarter of it was empty. A drawing that is small on its page was small in the video too, where nobody can go nearer. A pattern behind it ended where the page did.

**Decision.** For every video, with or without sound:

- **The drawing is as large as fits**, up to three times, and the same in all the steps that are shown, so that nothing jumps. The way that things take between two steps counts, not only where they stop, so nothing leaves the frame. What stands at the foot of a page, such as the list of arrows, comes near the drawing.
- **It stops 36 from the sides when wide, and 12 when tall**, where the width is what a phone has least of.
- **The words have a band of their own above it**, 40 dots high in letters of 1280 by 720, and 42 in 720 by 1280. They are over the drawing and never on it. Above, because players put their buttons over the foot. As many lines as they need, all of about the same length.
- **A drawing whose camera moves keeps its own frame**, because somebody chose what is seen. What was cut at its edges now goes on to the edges of the video.
- **A background covers the frame.**

Pictures, pages and slides stay as they were. The older command `nabu video`, in Node, still has the page in its frame, and goes away.

**What it changes for whoever uses Nabu.** A video made again looks otherwise. We looked at the fifteen scenes of this repository, wide and tall, before and after. Those with a list of arrows hardly change when wide, because they were as wide as the frame already. Boards get up to a third larger.

**What it can't do.** A tall frame wants a tall drawing. If the tall version of a board is a low, wide thing, there is still paper above and below: `tall` has to give it more height.
