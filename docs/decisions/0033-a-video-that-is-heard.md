# 0033: A video that is heard

**Accepted**, 31 December 2026. Built, for scenes and boards. A talk as a video, the next step of [the plan](../plan.md), is to use the same thing.

**Why.** A video that explains something is listened to as much as watched. Its steps lasted what it takes to read them, which is not what it takes to say them, so whoever put a voice on it afterwards had to choose between a voice that runs and a picture that waits.

**Decision.** Whoever asks for a video can give a sound file for each step, or for some: `sounds: [{ "step": 1, "data": "…" }]`, or `nabu make video scene.json -sound 1=hello.mp3 -sound 2=and-then.mp3`.

- **The step lasts what is said in it**: 0.3 seconds before, the sound, and 0.6 after, for a breath. If what moves in it takes longer, it lasts that. A step without a sound lasts what it always did, and a video without sounds has none.
- **What moves goes with the words.** A new value, a part that changes its place and what an arrow carries take as long as the sentence, up to four times what is usual: beyond that they creep. What appears comes at the start, as ever.
- **The engine is told the seconds, and nothing else changes.** They only make the plan of the steps another one, so a frame is still a function of its time. A `hold` was for reading, so the voice takes its place, except where a value goes on by itself: there the time was chosen for what is seen.
- **Nothing can drift.** The picture and the sound are placed by the clock of the video, and not one after the other. The track is made whole first, to the sample, and is as long as the frames.
- **Where a sound comes from is not our matter.** A person with a microphone, or a voice from a program. Nabu has no voices, asks no service and opens no address.
- **Every file is taken as if a stranger had made it.** MP3, WAV or Ogg, known by how it begins and not by its name. ffmpeg is told which, gets it through a pipe, may use no other protocol and only the decoders of those three. 10 MB and two minutes for each, 20 minutes for all, 32 MB for the request. What is empty, broken, silent or for a step that isn't there is an answer that names the step. Nothing of it is kept but the video.
- **As loud as each other**, by the measure that broadcasters use, ITU-R BS.1770: -18 LUFS in one channel, less for all of them if one has a sudden peak. The silence around the words of a file is cut, so that a breath is as long everywhere. Each begins and ends softly, so that nothing clicks.
- **AAC in one channel**, 96 kbit/s, in the same MP4. It is for a voice: music would lose its two sides.
- **`steps: [2, 5]` shows only some steps**, instead of `from` and `to` in seconds. With sounds nobody knows the seconds beforehand.

**For a talk.** A step is counted as the outline of a deck counts its stops. So its notes can be spoken one by one, and a deck needs only its own film, not another way to have sound.

**What else was thought of.**

- *To put the sound on afterwards, with ffmpeg.* It is what people did, and the picture doesn't know when anything is said.
- *To stretch or squeeze the voice.* It sounds like it.
- *One file for the whole video, and the times of the steps.* Somebody has to measure them, and one sentence that changes moves all of the rest.
- *To hold the last picture of a step until the voice is over.* Simpler, but a movement of two seconds is over while the sentence about it has hardly begun.

**If this is wrong.** The numbers are in `packages/engine/src/filming.ts` and `internal/sound`. Taking out `sounds` leaves videos as they were.
