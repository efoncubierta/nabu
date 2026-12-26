# 0006: One repository for Nabu, others for what uses it

**Accepted**, 26 December 2026.

**Decision.** The engine, the player, the server, the command, MCP and the example style stay together here. Anything that only uses Nabu gets a repository of its own.

| Repository | Holds | Now |
|---|---|---|
| `nabu` | Engine, server, command, MCP, Sketchbook, the example; later the player | Exists |
| One for each body of work | A style, scenes and decks | One exists |
| A learning platform or website | Accounts, progress, pages | Later |
| Features for companies, such as single sign-on | What is not open source | Later |

**For one repository.** A change to the format touches the types, the schema, the checker, the API and both doors. Here that is one change with one test run. An agent finds everything in one place. Nothing has to be published to try a change.

**Against.** Two languages in one place, and one history for parts that are released separately. A light command doesn't need a repository of its own: 0003 keeps it light, with a test.

**When to split.** When something has other owners, other access or another licence, or can change without the rest noticing. Not because it is big.
