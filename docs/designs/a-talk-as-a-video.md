# A talk as a video

**31 December 2026.** Step 2 of [the plan](../plan.md). `status.md` says what is built.

**Why.** To make a video of a talk one records the screen, speaks over it, cuts what went wrong, and does it all again when a slide changes. Somebody who wrote a deck with its notes has already said everything that is needed: what is seen, in which order, and what is said at each moment.

```bash
nabu make video talk.json                          # silent, and as long as it takes to say the notes
nabu make video talk.json -sounds voice/           # with 1.mp3, 2.mp3… one for each stop
nabu make video talk.json -subtitles picture -tall # for a phone, with the notes written below
```

**It works if** a deck that was written for a room gives, without a change, a video that nobody would want to cut; and if after changing one slide the same command gives the new one.

**It fails if** something has to be timed by hand.

## How long a stop lasts

A stop is where the talk waits for a click. It lasts as long as the longest of these:

1. **Its sound**, with the same breath around it as in a scene: [0033](../decisions/0033-a-video-that-is-heard.md).
2. Without a sound, **the time to say its notes**: 15 letters in a second, which is an easy speaker of English. By letters and not by words, so that it also serves for languages with long words. A letter of Chinese, Japanese or Korean counts as three.
3. Without a sound, **the time to read what is new on the slide**, at the same pace, and a second for each line of code up to ten. Never less than three seconds.
4. **Its movement**, always, and the change that brings it.

The clock is the same with subtitles and without, so a silent video can be given a voice later, or be spoken over.

- **One text for a slide with several stops** is shared out: its sentences go in order, to about the same length each. A list, one for each stop, decides it better, and the guide says so.
- **A sound that is missing** leaves that stop with its time for reading. The answer names the stops that have none, because it is usually a mistake.
- With a sound, what moves on a board goes with the words, as in 0033. Without one it takes its usual time.

## What is seen

- **The same pictures as the live deck**, with the same function for the change between two slides. After `carry` and `zoom` the first stop is there at once, as it is live, and after the others it draws itself.
- **Wide, it is the slide, dot for dot.** Tall, a slide has 720 by 960 and a phone 720 by 1280. A scene that fills its slide fills the phone. Words stay in the middle, and what lies behind them, a photo or a background, goes on to the edges.
- **Subtitles are off**, because notes are private: they say what the speaker wants to remember. `file` writes a `.vtt` beside the video. `picture` also writes them below the slide, which then gets a little smaller. They are never on it: the foot of a slide already has words.

## Decided simply

- **A slider stays where the step says.** Live, the speaker takes it. A video that moved it by itself would sooner or later show another value than the one that is being said. Whoever wants to show the movement writes it: a step with `set` goes with the voice, and `runs` goes on by itself, also while a stop waits.
- **There is no video inside a slide**, because a deck has no such slide. What moves in one is a scene, and that is filmed as it is.
- **Half an hour at most.** `steps` makes it in parts, which follow each other without a gap.
- **What stands still is drawn once.** Most of a talk is a picture that waits, so this is what makes a long one possible.

## Where it goes

| | |
|---|---|
| `packages/engine/src/talk.ts` | The film of a deck: times, frames, subtitles. No clock, and no page |
| `apps/host` | Gives it the scenes and the seconds of each sound |
| `internal/exports` | One video for scenes and decks: `steps` and `sounds` count stops, and `subtitles` is new |
| The command | `-sounds` takes a folder, and a deck finds its scenes in the files beside it |
