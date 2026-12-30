# 0029: Figures come in sets that a project asks for

**Accepted**, 30 December 2026. Built, with one set: `maths`. It changes where figures live, and not what they are: that is [0026](0026-figures.md).

**Why.** The engine had a list of its figures, and fractions were in it. A clock, a number line, a circuit and a turning Earth would follow, and everybody who makes a talk would carry all of them. [The plan](../plan.md) says it: the core has the ability to have figures, and the figures for maths are a set that one installs.

**Decision.**

- **The engine knows what a figure is, and has none.** `packages/engine/src/figures` turns any figure into items. A test holds that it names no set and no figure.
- **A set is a folder**, `figures/<set>`, with what it says about itself, its code, its format, its guide and an example of each figure. Nabu looks for sets where it looks for styles: in the folder it works on, in the extensions, and in its own. To install one is to put it there.
- **A project asks for a set after its style, as for a kit**: `clean,everyday,maths`. That name already reaches everything, so there was no other place to add: `project.json`, `-style`, a project in the server, the MCP tools, slides, materials and exports.
- **`dress` puts sets on a style**, as it does with a kit. Whoever has the style then has its figures, so the player and the slides didn't change, and a published bundle carries the code of its sets and of no other.
- **A board that asks for a figure whose set is not there is refused**, with the set to ask for: *f is a figure called fraction, which is in the set maths, and nobody asked for that set. Write it after the style: <style>,maths*. That comes before the format is checked.
- **The format of a board has the figures of its sets, and only those.** Each set has a `schema.json`, made from its types, and it is joined to the one of the board when it is asked for. By itself, the format of a board takes any figure.
- **The guide for boards ends with the guide of each set** that the style has. So nobody reads about circuits to draw a fraction.
- **A set has no revision**, like a style and unlike a kit: it is code, and comes with the server. What is made with it is a finished file, and doesn't change.
- **A set and a kit can't have the same name.** A kit in a project always says its revision, `maths@2`, so one that somebody has already is still found, and a name without a revision is the set.
- **A figure has one name in all the sets of a project.** Two sets that share one are refused together.

**Weighed.**

- *A field of its own, such as `"figures": ["maths"]`.* It says more clearly what it is, but it would have to be added to every request, command, tool, file and export that has a style today, and carried by every program around Nabu.
- *The name of the set in the board*, as `"figure": "maths/fraction"` or a list at the top. Then a board would say what it needs, but whoever reads a board could make a server look for code. What is installed is for whoever has the project.
- *All the sets always there.* Nothing to ask for, and everything to download, and to read for an agent.
- *A set as an extension.* An extension runs in a closed page of its own and never while something is drawn. It can bring a set, which is a folder like a style.
- *One npm package for each set.* There is nothing published yet. The library has them as `nabu/figures/<set>`, so that can still come.

**What it costs if it is wrong.** The name of a style is kept in projects, so taking the sets out of it would need a change in what is saved. Moving a figure to another set breaks the projects that have it, until they ask for the other one.

**Trust.** The code of a set runs in the page that draws, like that of a style, and that page can call nobody. Install one only from where you would take a style.
