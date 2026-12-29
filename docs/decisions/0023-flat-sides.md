# 0023: A solid is made of its flat sides

**Accepted**, 30 December 2026. Built.

**Why.** A space had points, lines and one surface over its floor. A box could only be drawn as its edges, so nobody saw which side was in front, and a net could not fold.

**Decision.**

- **An item of kind `face` is one flat side in a space.** Its corners are sums, like every other place, so a value can fold it or move it, and a slider or a step can move the value.
- **Nearer sides are drawn over the others**, by the middle of each. That is right for boxes, prisms, pyramids and their nets. It is wrong for sides that go through one another, which are not supported.
- **Light** comes from where it does for a surface, and falls on whichever of the two sides the viewer sees, because paper has two.
- **`clear` is glass**, for a solid whose back edges have to be counted.
- **A label is written in the middle of a side**, flat on the page, and is there only while it can be read: nothing covers it, and the side isn't seen from its edge.
- **A style draws a side with `board.face`.** It is optional, so a style that lacks it still works, and the checker says that it can't draw solids.

**What it leaves out.** Round solids, except as many flat sides. Pictures on a side. Dots and lines are placed by how far away they are, as before, and the checker doesn't say when a side hides one.
