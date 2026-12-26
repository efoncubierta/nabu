# 0014: Extensions, which add to the server and take part in its work

**Accepted**, 26 December 2026, by the owner. **Replaced in part by [0015](0015-engine-and-workspaces.md)**: the trial there worked, so the code of an extension runs inside Nabu. The services, the hooks before and after, and the secrets are gone. The folder, the list in the settings, the kinds, the exports and `replaces` stay as they are here. It changes one thing in [0012](0012-what-others-use.md): kinds of document are open now, because there is a second user for them.

**Why.** A program that builds on Nabu has documents, files and rules of its own. Without a place for them it needs a second store, a second command and a second set of tools for agents, all beside ours. And whoever runs a server wants to change how it works without changing Nabu.

**Decision.**

- **An extension is a folder with an `extension.json`** that says what it brings. The settings of the server list the extensions, with options for each. Only whoever runs the server can change that list: no request can, and a file that happens to be in a workspace doesn't count.
- **What is data needs no code**: kits, styles, and for a kind of document its format, its guide and an example. Nabu checks the format itself.
- **What is code is a service of its own.** Nabu asks it over HTTP, in JSON, so it can be in any language and have its own database. If it breaks, Nabu goes on. Nabu sends it everything it needs, and the service never has to ask back.
- **It can add** kits, styles, kinds of document and exports.
- **It can take part**, before and after:

| | Before | After |
|---|---|---|
| `check` | Refuse | Add problems, which show wherever that document is checked |
| `save` | Change the content, or refuse | Is told, with the revision |
| `render` | Refuse | Is told |
| `export` | Refuse | Is told, with the files |
| `remove` | Refuse | Is told |

- **It can replace** a kit, a style or an export, by saying so in `replaces`. Two extensions that want the same name stop the server at the start, with a message. Nothing is replaced in silence.
- **Nabu's own kinds and exports go through the same list.**

**The rules that make several extensions work together.**

- They run in the order of the settings. Each one sees what the one before it left.
- **The same request still draws the same picture.** So content only changes before saving, where the change can be seen and has a revision. Nothing changes a scene while it is drawn.
- **If an extension that has a say doesn't answer, the request fails and says which one it was.** A rule that is skipped when its service is down is no rule.
- **Being told is a favour, not a promise.** It happens once, after the answer, and is not tried again. An extension that must not miss anything looks at the revisions.
- A problem from an extension has its name in front, such as `house-rules/too-many`. It never stops a save by itself: to do that, refuse.

**What stays fixed**: the order, who may add an extension, and the format of a scene. Two extensions that could change those could not trust each other.

**In stages.** Every door is a promise to keep, so each one opens when something real goes through it.

1. The list, kits, styles, kinds, exports, and before and after. Built.
2. In place of ours: where things are kept, who may come in, the checker, and the search for places. Requests and tools of an extension's own.

**Weighed.** *WebAssembly inside the server*: one file and nothing to run, but harder to write, and without a network or a database until we open them. It can still come, with the same messages. *Go compiled with the server*: the fastest, but only Go, a new build for each change, and a fault stops everything. *Programs that Nabu starts itself*: the image has no Node or Python, and looking after processes is what containers already do. *Asking Nabu back for what is missing*: a second token and a second way for things to go wrong.

**What follows.**

- An extension sees the documents it takes part in, with the speaker's notes. Whoever adds one trusts it with them.
- 0008 still holds: a style is code that runs in the closed page. An extension with a style is trusted like any style that somebody put there by hand.
- Nabu keeps no data about whoever looks at a material, and has no model. What an extension does is up to whoever runs it.
- If an extension goes away, its documents stay. They can be read and removed, and the check says what is missing.
- A service may get code, because a style is a script. The settings can give each one a secret, and one that runs the style has to ask for it.
- Files from an extension come inside the answer, 100 MB at most. That is little for long videos.
