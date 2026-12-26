# 0005: Making and viewing are separate; files join them

**Accepted**, 26 December 2026. Built the same day: `nabu export … material`, and [the player](../../packages/player/README.md).

**Why.** Many more people look at a material than make it. Showing it can't depend on a server with Chrome in it, and other people should be able to put Nabu's scenes in their own web applications.

**Decision.**

```
 MAKING                                      VIEWING
 agent or person                             a reader
   │ nabu, MCP or HTTP                          ▲
   ▼                                            │
 nabu-server ──build──►  a material  ──────► any web page, with the player
 (Chrome, ffmpeg)        plain files         (no server, no Chrome)
                         on any web host        ▲
                                                │ only if it must know who is looking
                                             a learning platform, another repository
```

- **The server makes.** Nobody who only looks ever talks to it. If it is off, everything published still works.
- **A material is a folder of files.** `material.json` lists what is inside and the version of the format. Beside it: the scenes and decks as JSON, the style as one script, its fonts, and a picture of each scene, light and dark, with its alt text. It goes on any web host, or in git.
- **The player is the SDK.** One small script, with no framework, that draws scenes in the browser. The engine already does this; the player is that part of it, packaged:

  ```html
  <script type="module" src="/materials/water/player.js"></script>
  <nabu-scene src="/materials/water" scene="water/the-water-cycle">
    <img src="/materials/water/the-water-cycle.svg" alt="The sun warms the sea…">
  </nabu-scene>
  ```

  The picture inside is what people see without JavaScript, in a feed or in an email. The element reports `choose`, `step` and `turn`, and can be told to go to a step, so an application can ask a question and react. Wrappers for React and others stay thin.
- **A service for viewing is optional.** It is only needed to know who is looking: accounts, private links, answers, progress, statistics. That is a learning platform. It uses the player and the files like anybody else, keeps its own data, and lives in its own repository.
- **Outputs that need no player stay:** pictures, video, and slides as one file to send.

**Weighed.**

- *One service that makes and shows.* Fewer parts, but every reader depends on the heaviest one, it costs money for each view, and nobody can use Nabu inside their own site without running it.
- *Only pictures and video.* Works anywhere, but loses the steps, sliders and turning, which are the point.
- *An iframe from our server.* Easy to add, but it is the first problem again. An iframe of a material's own page is still useful, for sites that don't trust scripts.

**What follows.**

- The format of a material becomes a promise. The player says which version it reads and refuses the rest. When there is a second version, it will read both. A material carries the player it was made with, so it never has to change. A site can use a newer one instead, and old scenes get better for free.
- A style is code and runs in the page that shows it. A site should only load styles it trusts, and use an iframe for the rest.
- Fonts travel with the style, in its `fonts` folder, and so with the material. `npm run fonts -- <pack>` brings them.
- Speaker's notes stay out of a material unless somebody asks for them.
- What could be sold later is clear: running the server for a team, and the learning platform. The engine, player, command and server for one person are the open part. That is a direction, not a decision.
