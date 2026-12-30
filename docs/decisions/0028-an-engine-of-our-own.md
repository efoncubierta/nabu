# 0028: An engine of our own, and libraries for what is hard

**Accepted**, 30 December 2026.

**Why.** There are good programs to draw with, such as Inkscape and Gimp, and good canvas libraries for the browser. It was asked if Nabu should stand on one of them.

**Decision.**

- **Nabu keeps its engine.** Those programs are for a person who draws one picture by hand. Here a description comes first, and from it come the wide and the tall picture, the light and the dark one, every step, and a check of all of them. With a drawing program each would be drawn and put right by hand.
- **The engine stays small.** It is some 3,500 lines, and brings no library to the page.
- **Drawings from other programs are not imported.** Drawing one part is a small piece of the work, so an import would save little.
- **What is hard and already exists is taken, not written**: before 3D that looks real, or physics, look for a free library with a good licence.
