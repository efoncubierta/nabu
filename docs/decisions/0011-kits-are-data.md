# 0011: A kit is data, and a project keeps the version it has

**Accepted**, 26 December 2026. [0013](0013-kits-to-install.md) changes two things: a project can have several kits, and a kit can go on other styles. [0016](0016-backgrounds.md) adds backgrounds, and [0022](0022-values-drive-parts.md) parts that follow a value.

**Why.** Until now, a new part meant new code in a style, put there by whoever runs the server. Somebody who needs a tractor will ask a model for one, and code written by a model at a stranger's request can't run on a server or in somebody's browser.

**Decision.**

- **A kit is a document**: a style that draws it (`base`), and parts and colours. A part is a list of shapes with colour roles. The style draws them with its own pen, so they look like the rest. The engine checks a kit and never runs anything in it.
- Styles in code stay. They decide the pen, the views and the arrows, and only the person who runs the server installs them.
- **Every version of a kit is kept, and a project has one of them**, such as `garden@3`. A new version changes no project. Setting the style again brings it, and the answer says what that breaks.
- **Starters** are files in `kits/`, here or in the workspace. The first project that takes one gets a copy which is the user's own, so an update of Nabu can't change old work.
- **A big kit has sections**, so that a project can mix subjects. There are not enough colours for every meaning of every subject, so two sections may have similar ones, and the check warns about a scene that mixes them. A colour without a section is for all of them.
- **Names belong to a language.** Styles and kits carry names and explanations in English, Spanish, French, Italian, German and Portuguese. A project has one language, and it decides the names of parts and arrows, the words of the player, and the comma in numbers. A translation with missing parts is reported.

**Weighed.** *SVG as the format*: models write it easily, but it brings scripts, links and fixed colours, and can't take the pen of a style. *Kits that update themselves*: less work, and one day last year's talk looks different. *Text in several languages inside a scene*: a scene is a sentence as much as a picture, so a translation is another document.

**What follows.**

- Backgrounds and arrows are still only in styles.
- In a style with a solid view, a part without `blocks` stands up as a cut-out.
- The Portuguese is European. `pt-BR` gets it too, until it has its own words.
- The translations of the starters were written by a model. A native speaker should read them before a release.

**Added on 29 December 2026: what a shape lies on.** Lines are light in the dark theme, so eyes on a pale face could not be seen there, and kits gave pale things a dark colour in that theme. For a person that is wrong: people should look the same in both. With `on` and the name of a colour role, the line of a shape, and its ink, take the colour that can be seen on that role, which Nabu already works out for words. A kit that doesn't use it is drawn as before.
