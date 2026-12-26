# 0004: The server runs the engine in headless Chrome

**Accepted**, 26 December 2026.

**Why.** The engine is TypeScript, because it also draws in people's browsers. The server is Go.

**Decision.** The server joins the engine and a style with esbuild and runs them in one page of headless Chrome for each style. Pictures come from the same page.

**Weighed.** Tried with the 14 scenes there were:

| | Checking a scene | Same drawings |
|---|---|---|
| Chrome | 1 to 446 ms | Yes |
| Node | 1 to 450 ms | Yes, but one more thing to install |
| goja, inside Go | 17 ms to 10.6 s | 13 of 14 |

Writing the engine again in Go would mean two engines that must agree for ever.

**What follows.** A server needs Chrome even to check. A style's code runs in Chrome's sandbox. A scene that never ends is stopped after 30 seconds and its page is replaced.
