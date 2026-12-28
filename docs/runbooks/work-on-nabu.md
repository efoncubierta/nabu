# Work on Nabu

**You need** Node 24, Go 1.27, Google Chrome, and ffmpeg for video.

1. `npm install`: only tools for development, the type checker and the schema writer.
2. `npm run programs` builds `nabu` and `nabu-server` into `dist/bin`. Put that folder first in your `PATH`.
3. To change the engine or a style without building again, run the server from the source: `export NABU_SOURCE=$PWD`. It notices edits.
4. `npm run dev` shows the catalogue at http://localhost:4321.

**Before a commit:** `npm test`, `npm run types` and `npm run test:go`. They can run at the same time. The Go tests about repeatable frames need `npm run build` once.

GitHub runs the three again on each push, and looks for keys that somebody wrote down; on Mondays also for known faults in what Nabu uses. See `.github/workflows/check.yml`. It publishes nothing.

**It worked if** all three pass, and you have looked at what changed: `nabu render <scene> -all`, and `-tall`.

**Beside somebody else.** Two agents in one checkout overwrite each other. Whoever comes second takes a copy:

```bash
git fetch && git worktree add ../nabu-<topic> -b <topic> origin/main
cd ../nabu-<topic> && npm install && npm run programs
```

To finish: `git fetch && git rebase origin/main`, all the tests again, `git push origin <topic>:main`, and then `git worktree remove ../nabu-<topic>`. If the push is refused, somebody was first: fetch and rebase again, and never force it. The other checkout gets the change with `git pull --rebase`.

There are two commands called nabu for now. `bin/nabu.js`, in Node, has `dev`, `build`, `test`, `image` and `video`. `dist/bin/nabu`, in Go, is the new one. The first goes away as the API learns to do what it does.
