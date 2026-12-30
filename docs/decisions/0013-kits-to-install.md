# 0013: Kits are installed, and go together on any style

**Accepted**, 26 December 2026, by the owner. Built. It changes two things in [0011](0011-kits-are-data.md): a project can have several kits, and a kit isn't tied to one style.

**Why.** One kit for each project only works if every kit has everything. People who know nothing of each other will make kits, and somebody who draws how a shop's software works needs two of them. A kit for each trade is also something that can be made and shared without asking us.

**Decision.**

- **What a scene is drawn with is a style and the kits on it**, in one name: `clean,software,business@2`. It goes wherever the name of a style went. A project keeps the revision of each kit. A kit alone uses the style it was made with, its `base`.
- **The first kit keeps its names.** A part or a colour of a later one whose name is taken gets the id of its kit in front: `business-card`. So adding a kit at the end changes nothing that was drawn before.
- **Colours are judged where they meet.** Two kits can't know each other's colours, so a kit is only compared with itself. A scene that uses two that look alike gets a warning.
- **A kit for everybody brings its own colours.** One that draws with a colour that only its style has can't go on another, and the answer says which.
- **`nabu install` takes a kit** from a file, from an https address or from the ones that come with Nabu. A second one with the same id needs `-update`, and projects keep the revision they had. A kit may say who made it, its licence and where it lives.
- **The command fetches the address, and the server never does.** A server that opens any address it is given can be used to look inside its own network.
- **Three kits come with Nabu**: Everyday, Software and Business. Since 26 December 2026 there is a fourth, Home energy, and since 30 December a fifth, Euros. An agent made the fourth from the design system alone. Each is small and about one thing. Kits for one trade or one product live with whoever makes them.
- **There are two styles.** Clean is an even line and flat colour. The kits that come with Nabu and the examples start from it, and the owner chose it for that after seeing it. Sketchbook is a pencil, for whoever asks for it. No style is taken in silence: whoever names neither a style nor a kit gets the list. Every kit that comes with Nabu has to go on both, and a test looks.

**Weighed.** *A list of kits in a field of its own*: tidier, but every request, table, command and tool would need it, and an old project would have to be migrated. *A shop of kits*: somebody has to run it and look after what is in it. An address is enough until there are many. *A name with the kit always in front, as in `software.server`*: never a clash, and longer for everybody in every scene. *Refusing two kits that share a name*: two strangers who both drew a phone would make their kits useless together.

**What follows.**

- If the order of the kits changes, the names of parts can too. The answer to the change says which scenes break.
- Nothing tells you that a kit has a newer version at its address. You install it again.
- Arrows still belong to the style, so a scene that changes style may need other arrows. `flows` is in both.
- An agent that uses MCP can save a kit it wrote, or use one of the three. It can't install one from an address.
