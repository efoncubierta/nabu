# 0030: The set `science` is made of small models, and each says what it leaves out

**Accepted**, 30 December 2026. Built, with four figures: `circuit`, `light`, `day` and `heat`. What a figure is stays as in [0026](0026-figures.md), and sets as in [0029](0029-sets-of-figures.md).

**Why.** A picture of a lit bulb is drawn by somebody who knows that it is lit. If it is wrong, nothing says so, and pictures of science are often wrong: two bulbs in a row where the second is dimmer, a summer with the Earth nearer to the Sun, cold that goes into a hand. Whoever moves such a picture learns the mistake.

**Decision.**

- **An author gives the things, and never the result.** How many cells, where the lamp is, which latitude, how much water. What is lit, how high the shadow is, how long the day is and where both temperatures end is worked out, once, for the picture, the movement and the words. There is no way to write a bulb that is lit.
- **The simplest model that is true for what it shows**, and the guide says where it stops. A finer one would need numbers that nobody who explains this has at hand.

| | The model | Left out |
|---|---|---|
| `circuit` | Each branch has the push of all the cells, and its equal bulbs share it: current = cells / bulbs. Wires, switches and cells have no resistance | Cells that tire, bulbs that resist more when hot or burn out, short circuits, unequal bulbs, more than two branches |
| `light` | Straight lines from one point. Shadow = height × distance to the screen / distance to the object. On a mirror, equal angles | The soft edge from a lamp with a size, light that comes back from walls, curved mirrors, colours |
| `day` | A round Earth, parallel light, an axis that leans 23.44° and always the same way, months in even steps from the equinox | The bending of the air and the size of the Sun, which add some 10 minutes to a day, and the uneven pace of the Earth. The real days of the equinoxes and solstices differ by a day or two |
| `heat` | Same stuff, nothing lost: both end at the mean of their temperatures, weighed by their amounts | Different stuff, heat for the air, melting and boiling, how long it takes |

- **Each is tested against the same thing worked out another way**: the resistance of the whole circuit, triangles measured on the page, an Earth turned bit by bit and an almanac, and heat handed over in small bits.
- **A common mistake is never drawn, and the guide lists it**, under *Don't write*, because the figure can't stop a caption.
  - The Sun and the Earth stay as far apart in every month, and each picture says that it is not to scale, in the picture and in words. Nothing there is called summer or winter.
  - Heat has an arrow, from the warmer to the cooler. There is none for cold, and none when both are the same.
  - Equal bulbs in a row are equally bright.
- **Nothing is told by colour alone.** A brighter bulb has more and longer rays, a warmer body has higher waves in it, and a thermometer with its number, the night has an edge, and a place that can't be seen from here is a ring.
- **`ask`** keeps what a page asks about to itself: a question mark stands in its place, and neither the words, a name nor an id gives it away. It is a value like any other, so a step can answer.
- **`passed` in `heat` is a share of the heat, and not a time.** With a time it would have to say how fast, which depends on much that isn't there.
- **A bulb needs a way**: a branch without one would be a short circuit, and is refused with the reason. A child could copy it.
- **The liquid of a thermometer is red**, as children know it, and not the colour of its body. Both styles have a colour called `hot` for it, and say so in `nature`. A kit that gives its own `hot` changes it, and a style without one uses its warm colour. It has at least 4.5 to 1 with the page, since a thin tube is as hard to see as a word. Nobody needs the red: the numbers, the marks and the height say it.
- **The Sun is all there**, looked at again on 31 December 2026. It was only an edge at the side, pale, because it is far larger than the rest. Nobody saw a Sun in it, and children look for that first. Now it is a whole disc in full yellow with beams, and has its name where `write` is asked. The globe has some 86% of its size for it, at the least.
  - *It is smaller than the Earth in the picture, and that is wrong in any size that fits.* So the picture says that it is not to scale, as before, and the words too.
  - *The light arrives in parallel*, in rays that start beside the Sun and not in it. Its own beams are short, and only say what it is.
  - *Also tried*: thin dark beams, which look like a lamp, and a large piece of a Sun cut off at the side, which says better that it is huge, and could be anything yellow.
- **What gives light itself has a strong yellow**: the Sun and the lamp of `light`, which was as pale. A style says which in `nature`, as `glow`. Clean has a new colour for it, because its own are pale on purpose, and Sketchbook uses `heat`. Rays, lit walls and hours of light keep the warm colour. A bulb does too, because how strong its colour is says how bright it is.

**Changed in the engine for it**, each of use to any figure: a switch can be held in the picture; a style says which of its colours are warm and cool by nature; a figure hears what a step hides; a step can show a figure and hide a group of its pieces; a figure hears how much room it has, also while it says itself, can be as wide as the page, and leaves out what another one beside it says already; and a shadow is dark on the blackboard of Sketchbook.

**Weighed.**

- *Real units, volts and ohms.* For older learners they are the point. For most who explain a circuit they are four more numbers, and the comparison is what is seen. With `tells: "value"` the current is said in the unit of one cell and one bulb.
- *A circuit of any shape.* It would need a language for wires, and to place them. One loop and two branches show what series and parallel are.
- *`day` with both views in one figure.* On a phone each would be too small to touch. Two figures with the same values move together.
- *An orbit, with the Earth in four places.* It is the picture that most often teaches the mistake about the distance, because it is drawn as a long oval.
- *An Earth that turns by itself.* A value that goes on by itself isn't built. A slider and steps do it.

**What it costs if it is wrong.** The names of values are in boards that people wrote. A finer model can be added as a value that is left out by default, and then no board changes.
