// Command nabu-server is Nabu's API: the engine, the styles, and MCP over HTTP.
package main

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"github.com/efoncubierta/nabu"
	"github.com/efoncubierta/nabu/internal/server"
)

var version = "dev" // set when it is built for a release

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if err := server.Run(ctx, nabu.Files, version, os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "nabu-server:", err)
		os.Exit(1)
	}
}
