# 0032: A value can go on by itself, and anybody can stop it

**Accepted**, 30 December 2026. Built, for any value of a board. It adds to [0022](0022-values-drive-parts.md), and answers what [0030](0030-models-of-how-things-work.md) left open: an Earth that turns.

**Why.** A day that goes round, a clock, things given out one by one: some things are understood by watching them go on. A step moves a value once and is over, and a slider needs a hand. But what moves without end takes the eye away from the words, makes some people ill, and can bring on a seizure if it flashes. So it is only worth having together with everything below.

**Decision.** `"runs": { "hour": { "from": 0, "to": 24, "seconds": 12 } }` on a board.

- **A picture stays a pure function.** Whoever draws gives the seconds that it has gone on, `ran`, and where each value was when it began. The same seconds are the same picture. Without them, as in a picture, a PDF, print and the speaker's view, a board shows the value of its step. So each step is still one good picture, and the value starts from there and doesn't leap.
- **A video gives its own time**: a value goes on from when a step has settled until a step sets it or stops it, and then it eases to what that step says. The same second of a video is always the same frame.
- **It starts again, or goes `back`.** With `wait` it stays a while at each end. The board's value is weaker than the one that goes on, and that one is weaker than what a viewer moves.
- **What can't happen the other way round is never shown so.** A figure can say that one of its values only goes forward, and why, with `onward`. Then the check refuses `back`, and a sum that turns it round, such as `1 - p`. `heat` says it of the time that has passed, `day` of its hour and its month, and `clock` of its time: a clock that runs backwards by itself teaches a wrong thing to who is learning to read one. A slider and a step can still take all of them back, because then somebody does it, and comparing is what they are for. What starts again, as at midnight, is no way back.
- **It goes on in the `steps` that the author says**, or in all, but only while something that it moves is on screen.
- **It can always be stopped.** *Stop the movement* is a button in the player and in slides, where M does it too, in six languages. It stops all that goes on in the page, whichever player it is in, through an event, `nabu:halt`, that a page can send as well. *Start the movement* starts only its own. A viewer who asked for the stop isn't moved again by the next step.
- **It gives way.** Who chooses something, or takes hold of a slider with the same value, stops it until the next step, and it goes on from where they left it. It stops on a step of its slider, or of its own `step`, so never on three and a half things. A slider for another value doesn't stop it. While something is pressed it waits, so nothing slips from under a finger.
- **It starts by itself for nobody who asked for less motion.** For them the button starts it, in that step.
- **It stops while the page is hidden or the picture is out of sight**, and goes on from the same place.
- **A screen reader hears what it says once.** When a value starts to go on, its own `say` is read after the caption, once in each step, and not when it goes round, when it comes back into sight or when it is started again. Whoever asked for less motion hears it when they press the button.
- **The rest is only for the eye.** The next moment changes what is on the screen in its place, and never replaces it, so the keyboard stays where it was. Nothing that a screen reader hears changes until it stops: no name, no number, no slider that has the keyboard.
- **Drawing takes a third of the time at the most.** The page measures what each picture costs, and draws fewer if it is more. The value keeps its pace. What doesn't use the value isn't drawn again.
- **The check goes all the way round**, wide and tall, and at both ends of the other sliders. It refuses, with the code `movement`:
  - *what flashes or shakes*: comes and goes, changes colour or leaps there and back more than three times in a second, as in [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html). It is stricter than that: it doesn't ask how large the thing is;
  - *a jump where it starts again*, unless the author writes `"jump": true`. Both pictures are compared, not the numbers, so a full turn passes;
  - a start that isn't between both ends, and a movement that nothing on screen shows.
  A figure also tries it with every place of the sliders for its other values, and refuses what can't be right together.

**What it costs.** Measured in headless Chrome at the width of a phone, in both styles, with six boards on a page and one of them in sight, on a computer with nothing else to do.

| Processor | One picture | Of `heat` | Pictures a second | The page is busy |
|---|---|---|---|---|
| As it is | 1.5 to 4 ms | 3 to 4 ms | 60 | 9 to 23% |
| Four times slower | 1 to 3 ms | 6 to 10 ms | 60, and 30 for `heat` | 4 to 16%, and 21 to 31% for `heat` |
| Six times slower | 1 to 3.5 ms | 10 to 14 ms | 60, and 20 to 30 for `heat` | 4 to 20%, and 27 to 31% for `heat` |

`heat` with two bodies is the heaviest, because all its colours and waves change. The short ones look as cheap on a slow processor as on a fast one because Chrome slows it down by stopping it now and then, and a short task fits in between: on a real slow phone they cost more. With other work on the computer, 9 to 16 ms were measured for them at six times slower, and 33 to 44 for `heat`. The limit of a third held in every measure on the quiet computer.

**Weighed.**

- *CSS or SVG animations.* They cost less, but only move what they were told: a figure works its words, its shadow and its hands out from the value. And a video could not repeat them.
- *A new kind of step that repeats.* A step is what a viewer goes to. A value that goes on isn't a place to go to, and several steps can share it.
- *`back` for everything, so that nothing jumps.* Heat that goes back would flow from the cool to the warm. What only goes one way needs to start again, and to be seen doing it.
- *Stopping only the picture whose button was pressed.* A page with four of them would need four presses from the one person who can't bear them.
- *Leaving it to run on after somebody chose something.* What they read about would move away.

**What it costs if it is wrong.** The names in `runs` are in boards that people wrote. Without `runs` a board draws just as before, so it can be taken out of a player and leave good pictures.
