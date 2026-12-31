# The server doesn't answer

**`there is no Nabu server to ask`**: `nabu` looks in `NABU_SERVER`, beside itself, and in `PATH`. Build it with `npm run programs`, or set `NABU_URL`.

**`the local server stopped`** or **`did not start`**: the message has its log or says where it is. On a Mac that is `~/Library/Caches/nabu`, with one `.json` (address, token, process) and one `.log` for each folder. To start afresh, stop that process and delete its two files.

**`a browser is missing`** or **`ffmpeg is missing`**: the message says how to get it on that system. If the browser is somewhere else, say where in `NABU_CHROME`.

**`it can't make its sandbox here`**, or **`the browser doesn't draw for root`**: the message says what to do. In a container set `NABU_CHROME_SANDBOX=off`, as [our image does](../decisions/0008-container.md), because the container is already closed.

**`the fonts could not be fetched`**: the style has no `fonts` folder, so they come from Google. `npm run fonts -- <pack>` puts them in the style.

**`the database can't be used`**: check `NABU_DATABASE`, or that the data folder can be written. If it says it was made by a newer version, use that version.

**`finished files can't be kept in …`**: the server tried to write there and could not. The message ends with what the cloud answered. See [finished files](finished-files.md).

**A conflict when saving**: somebody saved after you read it. Read it again with `nabu get`, and make the change on that revision.

**Old answers after a change**: a new build of `nabu-server` gets a new server by itself, and the old one stops after ten idle minutes. If you changed the engine but didn't build, set `NABU_SOURCE` to the checkout.

**To watch one**, run it in a terminal: `nabu serve`. It prints the two variables that make other commands use it.
