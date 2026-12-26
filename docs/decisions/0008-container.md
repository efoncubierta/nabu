# 0008: One image with everything, and no network for the page

**Accepted**, 26 December 2026.

**Why.** The server needs Chrome and ffmpeg. Nobody should have to install those to try it.

**Decision.** One image on Debian, with Chromium, ffmpeg and both programs. `docker run` is enough: without a token it makes one and keeps it in `/data`. There is a Helm chart and a compose file with PostgreSQL. The process is an ordinary user, and the chart gives it a read-only disk and no privileges.

**Chrome's sandbox is off in the image.** Docker and Kubernetes don't let a process make the sandbox that Chrome wants. The ways around that are more privileges for the container, or a security profile that everybody has to install first. Instead:

- the container is the wall;
- the page runs the engine and a style, which are ours or were put there by whoever runs the server. A scene is data and never code;
- the page may load nothing: its security policy forbids it. Fonts are inside the styles, so it works with no network at all.

Whoever wants the sandbox too runs the image with a profile that allows user namespaces and sets `NABU_CHROME_SANDBOX=on`. Outside the image it is always on.

**Weighed.** *Alpine*: smaller, but another C library under Chromium and ffmpeg. *Two images, with and without video*: one more thing to choose, for about half the size. *Chrome in its own container*: more to run, and pages would go over the network.

**What follows.** It is about 400 MB to download and 1 GB on disk. If people could ever send styles of their own to a shared server, this has to be looked at again, because a style is code.
