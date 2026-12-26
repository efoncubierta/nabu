# 0010: Nabu finds the places, and writes them down

**Accepted**, 26 December 2026.

**Why.** In the first trial with agents ([evals](../../evals/README.md)), coordinates cost the most work: up to 25 checks for one scene. People who ask for a scene in a website will not write coordinates at all.

**Decision.**

- A scene may leave out `at`, `tall`, or the places of some parts. The engine finds them, for the wide picture and for the tall one.
- It tries many places and scores them with the same checker that people and agents see. Faults come first: overlaps, crossing arrows, small parts, rain that goes up. Taste comes after: short arrows, few corners, reading to the right and down.
- What has a place keeps it. New parts go next to what they are joined to.
- The same scene always gets the same places. The search counts what it has tried and never looks at the clock.
- **Saving writes the places into the document.** A later Nabu may place better, and must not move what somebody has approved.
- A style can say what belongs above what (`levels`), and which arrows only go up or down (`goes`), so a cloud isn't under the ground.

**Weighed.** *A layout library*: good with boxes and lines, but it knows nothing of our names, solid parts, steps or the tall version, and the checker does. *Finding places at every drawing*: an update could change pictures that were already approved.

**What follows.**

- Checking a scene without places takes from under a second to about eight. With places, a few hundredths.
- Long words on arrows can make a tall picture impossible. The checker then says that a shorter one may be enough.
- A person with an idea can still do better. `at` stays for that.
