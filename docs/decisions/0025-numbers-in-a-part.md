# 0025: A number inside a part is drawn as lines

**Accepted**, 30 December 2026. Built.

**Why.** Parts have no letters or numbers inside, because a name changes with the language and a part has no font. But some things are their number: the face of a clock, a coin, a banknote. Without it, whoever wants a clock puts twelve equations round a circle in every board, and a coin can't be told from another one without colour.

**Decision.**

- **A number may be in a part if it is what makes the thing itself**, and the same in every language. A name still goes below.
- **It is lines, like the rest of the part.** Nothing new is in the format, the engine or the styles: each pen draws a number as it draws a wire, so it grows with the part, fits it in every style, and an older Nabu draws it too. `tools/figures.ts` has the ten digits, € and c, and writes these parts into the kits.
- **`clock-face` is in Everyday**, with its numbers and its 60 marks, and without hands. The hands are the two that were there, put on its middle by a board: see [0022](0022-values-drive-parts.md). Without them it is a clock to draw on.
- **Euros is a kit of its own**: eight coins and six notes. They are plain drawings with a value, and nothing of what is on the real ones: no maps, bridges, stars or portraits. How large they are beside each other is true, because that is how they are told apart in a purse.

**Weighed.**

- *A new kind of shape with text.* It needs a font, its widths and a place in every style, and the extensions that read shapes would have to know it.
- *One part for a clock with its hands.* An angle for the hour hand and one for the other would do it, but it would be a second pair of hands, and a clock without them another part.
- *Pictures of real coins.* They have owners and rules of their own, and a style can't draw them.

**What it leaves out.** Other money. The note of 500, which is not made any more. Colours of the notes as in life: they are all of one colour, and the number tells them apart.
