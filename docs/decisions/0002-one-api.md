# 0002: Agents first, and one API behind every door

**Accepted**, 26 December 2026. [The plan](../agents.md) has the details.

**Why.** Most scenes will be written by agents. Some use a terminal, many use MCP, and later there will be web pages.

**Decision.** Everything Nabu can do is a request to its HTTP API. The command and the MCP tools each turn their input into one request and hold no rules. Scenes are plain JSON, problems are data, and an agent can see what it drew.

**Weighed.** Letting the command work directly on files, without the API. It would be a second path to build and test, and the two would drift. The local server that starts by itself gives the same comfort.

**What follows.** A new feature starts in `api/`. It is done when the command and MCP offer it too.
