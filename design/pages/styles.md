# Making a style

Make a kit if you want other things or other colours. Make a style only if you want **another pen**. A style is code, and whoever runs the server puts it there.

A style decides how a part, an arrow, a boundary, a slide and a board of maths are drawn. The engine decides what is on screen, where and when, and knows no style by name. The contract between the two is `packages/engine/src/style.ts`.

## What every style has

| | |
|---|---|
| Colours | `bg`, `raised`, `ink`, `muted`, `line`, `outline`, each for light and dark. Then the roles, each with its `-text` and `on-` |
| Lines | `line-edge` for details, `line-main` for outlines and arrows |
| Letters | `font-body`, and how wide its letters are, because a drawing can't ask the page |
| Movement | `motion-fall`, `motion-grow`, `motion-change`, `motion-beat`, `motion-ease` |
| Parts | A few of its own, enough to show what it is for |
| Arrows | Each different in line and in head, so that they differ without colour |
| Slides | The same seven layouts as every style: `title`, `section`, `statement`, `points`, `code`, `compare`, `close` |
| Colours by nature | `nature`: which of its roles is `warm`, for light and fire, and which is `cool`, for water. A figure asks for them, so that a lamp doesn't come out blue. One that needs two colours, such as the hands of a clock, has these |
| Maths | Axes, curves, bars, areas, vectors, dots and surfaces |
| A way to draw a kit | `own`, which takes the lines of a part and draws them with its pen |

## Rules

- **One idea.** Clean is an even line and flat colour on white. Sketchbook is pencil and crayon on squared paper, and chalk on a blackboard. Everything follows from that.
- **Its own colours leave room for kits.** Clean has four pale ones, so that a strong colour of a kit never looks like them.
- **Dark is another paper**, and not the same one with its colours turned round.
- **A shake is fixed.** It depends on the part and on the distance along the line, never on chance, so that every export is the same.
- **Every value is in `tokens.json`**, with what it is for. None is in the code.
- **A font has to be free to give away**, with every language of the kits, and its files travel with the style.
- **Movement explains.** Things arrive, travel or change. Nothing moves to decorate.
- **Four motions, in its own way.** A step can ask for `fade`, `slide`, `grow` or `draw`, and the style decides what each looks like. Without one, it uses the way that is most its own. All of them end in the same picture, and leave by the way they came. `part` does it for parts, and `arrive` for everything else: curves, equations and the words of a slide.

To begin, copy `packs/clean`, or `packs/sketchbook` for a pen with a shake. `node bin/nabu.js test` then checks contrast, tokens, parts, arrows, and that the engine learned nothing about your style.
