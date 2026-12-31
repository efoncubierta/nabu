# 0035: When tall, what stands on axes can have another place

**Accepted**, 31 December 2026. Built. It adds to [0022](0022-values-drive-parts.md) and [0034](0034-a-video-fills-its-frame.md).

**Why.** In the tall version of a board only the axes had another place. All that stood on them was squeezed with them. The size of a part goes with the width, so people and things that filled a wide picture were small in a tall one, with paper above and below. A journey from left to right is better from top to bottom on a phone.

**Decision.** `tall` already says where the axes go. Now it can also say where what stands on them goes, in their units, with sums that use the values:

```json
"tall": { "g": { "at": [60, 158], "size": [600, 790] }, "girl": { "on": "g", "at": [4, 9.5], "size": 9 }, "ball": { "on": "g", "at": ["across(t)", "down(t)"] } }
```

- **A part, a dot and words**: `at`, and `size` for the first two. Words had their size already.
- **A line and a vector**: `from` and `to`. **An area**: `from`, `to`, `y` and `base`.
- **`on` names the same axes again, and without it nothing changes.** A board of before could hold a place in pixels there for something on axes, and it was ignored. It still is, so every board of before looks the same.
- **What is left out is as in the wide version.**
- **It is the same drawing**: the same things, names, steps, values and words. Only places change, so that nobody who turns a phone gets another lesson of it.
- **The check looks at both**, and says `in the tall version` where a mistake is only there.

**What else was thought of.**

- *Other steps or other things when tall.* Then there would be two drawings to keep, and to describe for whoever can't see them.
- *Parts that grow by themselves when tall.* They would cover each other, and nobody chose it.
- *A value that says whether it is tall*, for use in any sum. It is stronger, but each sum is harder to read, and a size can't be a sum.

**What it can't do.** Axes keep their range, and curves, paths, bars, arcs and grids their place on them. What a slider takes hold of follows its new place.
