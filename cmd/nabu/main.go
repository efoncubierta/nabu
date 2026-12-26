// Command nabu asks a Nabu server for things, for people and for agents. It draws nothing itself, so it stays small.
package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/efoncubierta/nabu/internal/cli"
)

var version = "dev" // set when it is built for a release

func main() {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	os.Exit(cli.Run(ctx, version, os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
}
