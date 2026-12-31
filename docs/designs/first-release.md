# The first release

**31 December 2026.** Step 4 of [the plan](../plan.md). Prepared, and not published. [What was decided](../decisions/0041-the-first-release.md).

**Why.** Today somebody needs Go, Node and a checkout to make one slide. Whoever gives a talk on Thursday won't do that.

```bash
curl -fsSL …/install.sh | sh
nabu new my-talk && cd my-talk
nabu make video talk.json
```

**It works if** somebody who never saw it has a film of their own in ten minutes, and never has to read a manual to get past a message.

**It fails if** they are told that something is missing after they waited, or in words that don't say what to do.

## The least there can be

- **One line installs it.** Two programs, no password, nothing else touched. What was fetched is checked before it is used.
- **It uses the browser and the ffmpeg that are there.** We don't bring them: they are large, and somebody else keeps them safe. What is missing is told at once, all together, with the command that gets it on that system.
- **It begins with something that is good already**, and not with an empty file. People change what they see more easily than they write what they don't.
- **The first page says what one gets**, shows it moving, and has the three commands. What is for programs, servers and styles is a click away.

## What has to be right before anybody sees it

Nothing private, now or in an older commit. The licence of everything inside. No fault that is known. The owner presses every button, from [a list in order](../runbooks/release.md).
