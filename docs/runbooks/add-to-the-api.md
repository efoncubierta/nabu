# Add something to the API

1. Types and a client method in `api/api.go`. Keep it light: this package is inside the command.
2. The request in `Routes()` in `internal/server/server.go`, and the same in `api/openapi.json`. A test compares them.
3. If the engine has to answer, a function in `apps/host/src/host.ts`. JSON in, JSON out.
4. The command in `internal/cli/cli.go`, with its line in the help.
5. A tool in `internal/mcpserver/mcpserver.go`, or better, an option of one that exists. Every tool is paid for in each conversation.
6. Add it to `TestOneSceneThroughEveryDoor` if people depend on it.

Within `/v1`, only add. Mistakes that a caller can put right are an `api.Error` with a code and a sentence that says what to do.
