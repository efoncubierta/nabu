# Make a release

When a version is ready for others. The tools make and check everything. They publish nothing: that is the owner's, in the order below.

## Before

1. In `package.json`, the number of the version. [How it is numbered](../decisions/0041-the-first-release.md). `packages/player/package.json` and `deploy/helm/nabu/Chart.yaml` have it too.
2. In `CHANGELOG.md`, what changed, in the words of whoever uses it.
3. `npm test`, `npm run test:go`, `npm audit` and `go run golang.org/x/vuln/cmd/govulncheck@v1.11.0 ./...`.
4. Commit.

## Make it

```bash
NABU_PRIVATE=~/names.txt npm run release     # a file of names that must not go out, one in each line
```

It looks at every file and every older commit for folders of somebody, keys, accounts, addresses and those names, and for files that are too large. It reads the licence of everything that goes into the programs. If something is wrong it says what, and makes nothing. If not, `dist/release` has:

| File | What it is |
|---|---|
| `nabu-<version>-<system>.tar.gz`, four | `nabu` and `nabu-server`, with the licences of everything in them |
| `install.sh` | What the line of the README runs. It checks what it fetched before it installs it |
| `SHA256SUMS` | What `install.sh` checks with |
| `notes.md` | The text of the release, from `CHANGELOG.md` |

## Try it as somebody would

In a computer or a container that never had it:

```bash
NABU_FROM=dist/release sh dist/release/install.sh
nabu new my-talk && cd my-talk && nabu make video talk.json
```

## What the owner does, in order

The first time only:

1. The name is Nabu, and GitHub is its home: that is decided. It is hard to change after this.
2. Make the repository public. Its whole history is read by whoever wants to.

Each time:

3. `git tag v0.1.0 && git push origin main v0.1.0`
4. `gh release create v0.1.0 --title 0.1.0 --notes-file dist/release/notes.md dist/release/*.tar.gz dist/release/install.sh dist/release/SHA256SUMS`
5. Run the line of the README on another computer. **It worked if** it ends with a video.
6. The first time, take the note "Not released yet" out of the README.

Not needed for 0.1, and each can come later by itself: the image for Docker, the chart, the player on npm, and Homebrew.

**If it went wrong**: `gh release delete v0.1.0` and `git push origin :v0.1.0` take it away. Whoever has it keeps it, so mend it with the next number and don't use the same one twice.

## The programs are not signed

macOS stops a program that was downloaded with a browser and that Apple doesn't know. What `curl` fetches isn't marked, so the line of the README works. Signing needs an account of Apple, which costs money every year.
