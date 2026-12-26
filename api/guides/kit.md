A kit is parts, colours and backgrounds of your own, to put on a style. It is data: you say which shapes a part has, and the style draws them with its own pen. A project can have several: `clean,software,my-kit`.

- `base` is the style it was made with, and the one it gets if nobody names another. The style's own parts stay, and yours are added. One of yours with the same id takes the place of the style's. If two kits share an id, the first keeps it and the other gets its kit's name in front: `business-card`.
- `"nabu": 1` at the top is the version of the format. Write it, so that this still opens when the format changes.
- For a kit that goes on every style, use only its own colours, `page` and `ink`, and look at it with `-style` and each one. `by`, `licence` and `home` say whose it is, what others may do with it and where it lives.
- **A part is a small drawing** from back to front, inside x -74 to 74 and y -52 to 50. 0, 0 is the middle, y goes down, and the part stands on y 50. Use all the room: beside other parts, a small drawing looks lost.
- One thing in each part, and nothing that may change in a story: a sun drawn into a solar panel still shines at night. Leave what is open open: bars and wires are lines.
- Shapes: `shape` (a closed outline through points), `circle` (one radius, or two for an oval), `box` (by its middle and size) and `line` (open, `thin` for details). `smooth: true` makes a curve of the points. `mirror: true` draws the shape again on the other side of x 0: half a leaf is enough.
- `fill` is a colour role, never a value, `page` for the colour of the page (windows), or `ink` for something dark and small (eyes). Outlines come by themselves.
- **Draw the thing by what makes it itself**, seen from the side where it is easiest to recognise: a fish from the side, a crab from above. Four to ten shapes. The big ones first, then one or two details. No letters or numbers inside: a name goes below.
- Shapes that touch look better if they overlap a little.
- Colour means something, so a part has the role of what it is, and not the colour it has in life. A new role in `colours` needs a `use` and one value for light; `dark` is for the dark theme. Nabu works out a readable version for words.
- `use` says what the part means and when to use it. Whoever writes scenes only sees that and the name.
- `level` is sky, ground or underground, for styles where up is up.
- `blocks` is the same part in three dimensions, for styles with a solid view: boxes and cylinders on a floor, x and y -60 to 60, 120 high. Without them, the drawing stands there as a cut-out, which is fine for most.
- `backgrounds` are paper to draw on: `fill` is a tint of a colour role, and `tile` a pattern that repeats, with a `size` and up to 12 `shapes` around its middle. Nabu makes the tint pale enough for words, and lines come in the quiet colour of the style. What crosses an edge goes on in the next tile. It doesn't move with the parts, so never draw a horizon or a place in it: that is a group in the scene. Few and large shapes. `use` says when to take it, and most scenes need none.
- `words` has the names in other languages: `"words": { "es": { "parts": { "fish": { "name": "Pez", "use": "..." } } } }`. A language you start needs a name for every part.
- Render the kit to see every part, and look at each one: would somebody who doesn't know its name recognise it? Then look at the dark theme.
- Projects keep the revision of the kit they have. To give one the last revision, set its style again, with all its kits; the answer says what that breaks. So taking a part away or giving it another id hurts nobody until then.
