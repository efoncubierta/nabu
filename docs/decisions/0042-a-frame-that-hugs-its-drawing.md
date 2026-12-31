# 0042: A kit can have frames that hug what is drawn

**Accepted**, 31 December 2026. Built. It takes what [0034](0034-a-video-fills-its-frame.md) does for a video to pages, slides, paper and pictures.

**Why.** A frame is always 1280 by 720, or 720 by 960 when tall, whatever is in it. Whoever writes a scene chooses places by numbers and rarely sees the tall version, so many drawings are small in the middle of paper, or stand at the top with half a frame empty below. On a phone that is a small drawing in a large empty box. In some 1500 drawings of one user, more than half left over a fifth of their tall frame empty.

**Decision.** A kit can say `"frame": "fit"`. Then, for every scene drawn with it:

- **The box is worked out by the engine**: all that the scene takes in all of its steps, on the way from one to the next, wherever its values go by themselves, and wherever a viewer can leave its sliders. It is one box for the whole scene, so nothing jumps.
- **The drawing gets larger**, all of it by as much: lines, words and parts keep their proportions. It never gets smaller. It stops at 1.8 times, or 1.5 for a picture without its words, which has something else beside it; at the sides, at the height that a frame has, and where its largest words would be 60 high when tall or 56 when wide.
- **The paper that is left goes.** The frame ends just below the drawing, so it is at the most as high as before.
- **The words of a step stay where they are**, and as large. The drawing begins below the longest of them.
- **What reaches both sides**, such as a photo or a sea, keeps its size and its place across. **A camera that moves** keeps its frame, as in 0034.
- **A slide is always as high**, and has the drawing as large in the middle of the room. A slide that asks for `fill`, and a video, are as they were: they filled their frame already.

**Why the kit says it, and not each scene.** It is a matter of taste, like colours: whoever makes a kit decides once for all that is drawn with it, also for what was written before. No document changes. Without the word everything is as it was, to the letter, so nobody has to do anything.

**What a program gets.** `Film.slide` is the film in a frame of the usual height, for a program that makes its own slides. `whole: true` in `FrameOptions` draws the frame as it was written, for whoever keeps places of a picture as numbers, such as a crop.

**What else was thought of.**

- *A word in each scene.* It would be in all of them, and whoever forgets it gets the small drawing.
- *Only cutting the paper*, without growing. A drawing in the middle of a wide page has paper at its sides, and a page gives it the same width either way.
- *Arranging the drawing anew.* A column of six things is as high as the frame, and stays narrow. That is for `tall` to change, by hand: see [0035](0035-a-drawing-of-its-own-when-tall.md).

**What it costs.** Working out the box takes some 8 ms for a scene, and up to 300 for one with ninety things that all move, once. If it is wrong, it is one word in a kit.
