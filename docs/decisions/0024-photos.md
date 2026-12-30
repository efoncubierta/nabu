# 0024: A photo can lie on a board

**Accepted**, 30 December 2026. Built.

**Why.** Some things have to be seen as they are: an animal, a place, an old object. Nabu could only draw, so a photo stood outside the picture, and nothing could point at it.

**Decision.**

- **An item of kind `photo` on a board**, below everything else. Axes in the same place let lines, circles and dots point at it, so nothing new was needed for that.
- **The picture is written out in the file**, as `data:`, in JPEG, PNG or WebP. A file of Nabu stays whole by itself, works without a network, and never tells another site who looks. SVG is left out, because it can hold a program.
- **At most 600,000 letters**, some 440 kB. 700 dots across are enough for most, and take 100 to 270 kB.
- **It has to say whose it is**, and that is written below it. The checker can't know if the licence is good.
- **The player keeps a photo that is on screen** while it draws the rest again, or it would flicker.

**What it leaves out.** Cutting, turning or changing the colours of a photo. Photos on a side of a solid, and in diagrams, which have no place for them yet. Photos kept once and used by many files.
