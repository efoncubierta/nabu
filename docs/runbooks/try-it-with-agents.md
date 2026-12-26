# Try Nabu with agents

Do this after a change to the format, the checker, the guides or the command. It shows whether agents still get from a plain request to a finished material, and what stops them.

1. Build the programs: `npm run programs`.
2. Start a trial in an empty folder outside the repository:

   ```bash
   node evals/trial.mjs start /tmp/trial
   ```

   Each request in `evals/requests.json` gets a folder with its own `nabu`, and its own server and data, so agents can't find each other's work. To offer more styles, put them in `/tmp/trial/workspace/packs` first.
3. Give each request to a new agent that knows nothing about Nabu. Use the words in [evals](../../evals/README.md), and the same model every time.
4. When all have finished, and before you run a command yourself:

   ```bash
   node evals/trial.mjs report /tmp/trial
   ```

5. **Look at the pictures.** The numbers don't say whether a drawing explains anything.
6. Stop the servers: `node evals/trial.mjs stop /tmp/trial`.
7. Write the results in `evals/README.md`, with what you changed because of them.

One run of one agent says little. Two runs of the same request can differ twofold, so act on what several agents trip over, or on a cause that you can reproduce.
