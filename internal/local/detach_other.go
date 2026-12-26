//go:build !unix

package local

import "os/exec"

func detach(*exec.Cmd) {}
