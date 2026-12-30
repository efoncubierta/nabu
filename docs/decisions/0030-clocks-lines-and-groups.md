# 0030: What a clock says, what it takes, and how it is held

**Accepted**, 30 December 2026. Built. It adds to the set `maths`, as [0026](0026-figures.md) and [0029](0029-sets-of-figures.md) say.

**Why.** Each figure has a few choices that a saved board then depends on: what its values are, what it gives away, and what it refuses.

**The clock.**

- **`time` is `"7:25"`, or a sum that counts minutes from midnight.** People write the first. A slider and a step need the second: one number that grows means that the hands go together, that they go on past 12 into the next hour, and that a step from 3:00 to 3:30 turns them without a jump. Hours and minutes apart could say 3:75, and `h * 60 + m` still makes one of two.
- **The short hand has no value of its own.** So it can't be wrong.
- **One slider holds either hand.** A figure can have `handle` and `handle2` now, which move with the same value. A hand that goes round more than once takes the short way to the pointer from where it is. Before, it went to the first turn in which it is there.
- **A slider can be written `"as": "time"`**: 445 is `7:25` beside it, and for whoever hears it.
- **`look` says where each hand points**, and `value` the time as people say it: *half past 7*, *halb 8*, *7 heures et demie*. With 24 hours also as 19:30, because nobody can see on a face with twelve numbers which half of the day it is. A quiet slider keeps the time, and not where the hands point: whoever turns them without seeing them has to know that.
- **The hands stop before the numbers.** On a real clock they cover them. Here every number can be read at any time, and a finger on a hand covers less.
- **As many clocks as can be read**: six, three with another ring of numbers, one with both.
