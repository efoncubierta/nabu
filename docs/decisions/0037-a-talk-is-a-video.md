# 0037: A deck becomes a video, and its notes are the clock

**Accepted**, 31 December 2026. Built. [The design](../designs/a-talk-as-a-video.md) has all of it.

**Why.** A deck with its notes already says what is seen, in which order, and what is said at each moment. To make a video of it one still had to record the screen, speak over it and cut.

**Decision.**

- **`video` takes a deck, as it takes a scene.** `steps` and `sounds` count its stops, as its outline does. There is no other command, and nothing new to write in a deck.
- **A stop lasts as long as the longest** of its sound, or without one the time to say its notes or to read what is new, and always its movement. It takes 15 letters in a second. Nobody times anything by hand.
- **The film is made in the engine**, as a pure function of the deck, the seconds of each sound and the time. So the test can say that a wide video has the same pictures as the live deck, to the letter, also in the middle of a change.
- **One text for a slide with several stops is shared out** by its sentences. The outline says so too, so that whoever records a voice reads the same words that the video counts.
- **Subtitles are the notes, and only if somebody asks.** Notes are private, and a video goes to everybody. `file` is a `.vtt`; `picture` also writes them below the slide, which gets smaller for them.
- **Tall is the frame of a phone**, 720 by 1280. A scene that fills its slide fills it, words stay in the middle, and photos and backgrounds go on to the edges.
- **What stands still is drawn once**, and the page says from when to when. In a talk that is most of the time.
- **A deck finds its scenes** in the files beside it, for `make`, `check` and `render`. With several files and no `-of`, `video` and `slides` take the first one.
- **A stop without a sound, when others have one, is named** in the answer, as `silent`. The video is made all the same.

**What else was thought of.**

- *A time in seconds for each stop, in the deck.* It is one more thing to keep right when a slide changes. A sound or a note says it.
- *A slider that moves by itself in the video.* It would show other values than the one that is being said. A step with `set`, or `runs`, says when and how far.
- *Subtitles over the slide*, as players do. The foot of a slide already has words.
- *A shorter video when nobody sees the notes.* Then the same deck would have two clocks, and a voice could not be added later.

**What it can't do.** Half an hour is the most, and 20 minutes of sound: `steps` makes it in parts. The pace is that of English for every language that is written with letters. Subtitles in the picture break their lines at spaces, so a long sentence in Chinese or Japanese is better as a file. There is no music and there is no video inside a slide.

**What it changes for whoever uses Nabu.** `notes` in the outline of a deck was the whole text at every stop when a slide had one text. Now each stop has its part. An export has `silent` if it needs it. In a `carry`, live too, a thing that gets much smaller or larger keeps fine lines on its way: before, a small drawing was blown up with its lines. `nabu make video` and `slides` with several files need no `-of`. Nothing else is different: a deck, a scene and their videos are as they were.
