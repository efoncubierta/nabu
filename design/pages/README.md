# Nabu kits and styles

Nabu turns a description into diagrams, boards, slides and video. What they look like comes from a **style** and a **kit**. This is how to make both, for people and for agents.

- A **style** is a pen: how lines, arrows, words, slides and maths are drawn. It is code, and there are few. [Making a style](styles.md)
- A **kit** is what there is to draw: parts, colours and backgrounds, as data. Anybody can make one, and nobody's code runs. A project puts one or more on a style: `clean,software,business`.
- A **part** is one small drawing with a name and a meaning, such as a server.
- A **scene** puts parts in their places and shows them in steps. It never says how they look.

Every picture here is drawn by Nabu, with the style called Clean and the three kits that come with it: Everyday, Software and Business. They are the example, and not the rule: another style has other colours and another pen. What holds for all of them is in [what we keep to](principles.md).

## To make a kit

1. **List what the scenes have to say**, and then the things in them. Look first at what is there: `nabu kits` and `nabu style clean,software`. A part that exists is better than a second one like it.
2. **Choose the colours by meaning.** Write the `use` before the value. If you can't say in a sentence what a colour means, it is decoration, and it goes.
3. **Draw the parts**, starting with the three that will be seen most. The box, the order and the mistakes to avoid are under Components.
4. **Check it**, and look at every part: in both themes, small, and without colour.
5. **Try it in a real scene** before drawing the rest. A part that looks right alone can look lost beside others.

```bash
nabu style clean -for kit           # the format, and a finished example
nabu check my-kit.json              # what is wrong, and where
nabu render my-kit.json             # every part on one sheet
nabu render my-kit.json -style sketchbook   # the same with another pen
nabu install my-kit.json            # keeps it, with its versions
```

An agent does the same with `describe_style`, `check`, `render` and `write`.

## Drawing

- **Draw a thing by what makes it itself**, from the side where it is easiest to recognise: a car from the side, a key from above.
- **Four to ten shapes**, from back to front. The big ones first, then one or two details.
- **Use all the room.** The box goes from -74 to 74 across and from -52 to 50 down. A part stands on y 50.
- **Overlap a little.** Pieces that only touch look broken with a pen that shakes.
- **No letters or numbers inside.** The name goes below, and it has to change with the language.
- **Outlines come by themselves**, in `outline`. Don't draw them.
- **One look for a whole kit.** The same amount of detail in all its parts, and things that belong together from the same side.

## Colour

- **A colour says what a thing is, and not what colour it has in life.** A bird is `living`, also a blue one.
- **Name the job**: `danger`, not `red`.
- **Give one value for light and one for dark.** Nabu works out the version for words (`danger-text`) and what can be read on it (`on-danger`), at 4.5 to 1 or better.
- **Few.** Up to eight or so that meet in one scene. A kit takes 24 at most.
- **Two that meet in a scene must look different**, also to somebody who confuses red and green. Colours of different kits may be alike, if they never meet. The check says when they do.
- `bg`, `raised`, `line`, `muted`, `ink` and `outline` belong to the style. A kit doesn't use them for meaning.

## Backgrounds

- **Most scenes need none.** White, or the page of the style, is the best paper.
- **It is paper, and not a place.** It stays where it is when parts move, so a horizon or a shore in it would say something false. For an area with a meaning, a scene has groups.
- **Choose a colour by its meaning**, as for a part. Nabu makes it pale, so that every word can be read on it.
- **Few and large shapes**, far apart. If you see the pattern before the parts, it is too much.

## A kit for everybody

- **Don't count on a style.** Take every colour from the kit itself, or `page` and `ink`. A kit that uses a colour of one style can't go on another, and Nabu says so.
- **Look at it with every pen**: `nabu render my-kit.json -style sketchbook`.
- **Small and about one thing.** People put several together, so a kit doesn't need everything.
- **Say whose it is**: `by`, `licence` and `home`, the address where newer versions are.
- **Never give an old id a new meaning.** Somebody's scene still uses it.

If two kits of a project have a part with the same id, the first one keeps it, and the other gets the name of its kit in front: `business-card`.

A kit is one file. Put it at an https address, and anybody can have it:

```bash
nabu install https://example.com/my-kit.json
nabu project talk -style clean,my-kit
```

## Words

- **A name has one or two words**, as somebody of that age would say it.
- **`use` is for whoever chooses.** It says what the part means and when to take it: "Work that waits its turn, in order." An agent sees only that and the name, never the drawing.
- **Every language is whole or absent.** A language you begin needs a name for every part. German names are long: look at them in a tall scene.

## A kit is ready when

- `nabu check` finds nothing;
- somebody who hasn't seen the names recognises every part;
- the parts still say what they are at the size of a phone, and in grey;
- both themes have been looked at, and not only worked out;
- every colour has a `use`, and at least one part uses it;
- one real scene has been made with it.

## Where it comes from

This system is made from Nabu's own repository, in `design`. To change a colour or a part, change the kit or the style there, and make it again with `npm run design`. A value changed only here is lost the next time.
