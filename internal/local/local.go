// Package local finds the server of a folder on this computer, or starts one.
// It must stay light: the command line is built from it.
package local

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/api"
)

// State is what a server leaves for the command line. The file can only be read by its owner.
type State struct {
	URL   string `json:"url"`
	Token string `json:"token"`
	PID   int    `json:"pid"`
	Build string `json:"build"`
}

func Write(path string, s State) error {
	b, err := json.Marshal(s)
	if err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".state-") // 0600
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if err := errors.Join(err, f.Close()); err != nil {
		os.Remove(f.Name())
		return err
	}
	return os.Rename(f.Name(), path)
}

func load(path string) (s State, err error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return s, err
	}
	return s, json.Unmarshal(b, &s)
}

// Remove takes the file away, unless another server has written it since.
func Remove(path string, pid int) {
	if s, err := load(path); err == nil && s.PID == pid {
		os.Remove(path)
	}
}

// Build tells one copy of a program from another, so that a new version is not answered by an old one.
func Build(program string) string {
	program, _ = filepath.EvalSymlinks(program)
	i, err := os.Stat(program)
	if err != nil {
		return ""
	}
	return fmt.Sprint(program, i.Size(), i.ModTime().UnixNano())
}

// Data is the folder for what a server saves on this computer: NABU_DATA, or one for the whole user, so that projects are the same from every folder.
func Data() string {
	if d := os.Getenv("NABU_DATA"); d != "" {
		return d
	}
	if d, err := os.UserConfigDir(); err == nil {
		return filepath.Join(d, "nabu")
	}
	return ".nabu"
}

// Program finds nabu-server: NABU_SERVER, then beside this command, then in PATH.
func Program() (string, error) {
	if p := os.Getenv("NABU_SERVER"); p != "" {
		return exec.LookPath(p)
	}
	if me, err := os.Executable(); err == nil {
		if me, err = filepath.EvalSymlinks(me); err == nil {
			if p, err := exec.LookPath(filepath.Join(filepath.Dir(me), "nabu-server")); err == nil {
				return p, nil
			}
		}
	}
	if p, err := exec.LookPath("nabu-server"); err == nil {
		return p, nil
	}
	return "", errors.New("there is no Nabu server to ask. Install nabu-server on this computer, or set NABU_URL and NABU_TOKEN to use another one")
}

// Connect gives a client: of the server in NABU_URL, or of a local one, which it starts if it has to. NABU_WORKSPACE puts it in one.
func Connect(ctx context.Context) (*api.Client, error) {
	c, err := connect(ctx)
	if w := os.Getenv("NABU_WORKSPACE"); err == nil && w != "" {
		c.Base = strings.TrimSuffix(c.Base, "/") + "/workspaces/" + url.PathEscape(w)
	}
	return c, err
}

func connect(ctx context.Context) (*api.Client, error) {
	if u := os.Getenv("NABU_URL"); u != "" {
		return &api.Client{Base: u, Token: os.Getenv("NABU_TOKEN")}, nil
	}
	program, err := Program()
	if err != nil {
		return nil, err
	}
	folder, err := os.Getwd()
	if err != nil {
		return nil, err
	}
	data, err := filepath.Abs(Data())
	if err != nil {
		return nil, err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return nil, err
	}
	cache = filepath.Join(cache, "nabu")
	if err := os.MkdirAll(cache, 0o700); err != nil {
		return nil, err
	}
	name := fmt.Sprintf("%x", sha256.Sum256([]byte(folder+"\x00"+os.Getenv("NABU_SOURCE")+"\x00"+data+"\x00"+os.Getenv("NABU_DATABASE")+"\x00"+os.Getenv("NABU_FILES"))))[:16]
	path, build := filepath.Join(cache, name+".json"), Build(program)
	alive := func() *api.Client {
		s, err := load(path)
		if err != nil || s.Build != build {
			return nil
		}
		c := &api.Client{Base: s.URL, Token: s.Token}
		ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		if h, err := c.Health(ctx); err != nil || h.Name != "nabu" {
			return nil
		}
		return c
	}
	if c := alive(); c != nil {
		return c, nil
	}

	logs := filepath.Join(cache, name+".log")
	log, err := os.OpenFile(logs, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return nil, err
	}
	defer log.Close()
	cmd := exec.Command(program, "-listen", "127.0.0.1:0", "-folder", folder, "-data", data, "-idle", "10m", "-state", path)
	cmd.Stdout, cmd.Stderr = log, log
	detach(cmd) // it stays when this command ends, or is interrupted
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	gone := make(chan struct{})
	go func() { cmd.Wait(); close(gone) }()
	limit := time.After(15 * time.Second)
	for {
		if c := alive(); c != nil {
			return c, nil
		}
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-gone:
			b, _ := os.ReadFile(logs)
			return nil, fmt.Errorf("the local server stopped: %s", b)
		case <-limit:
			return nil, fmt.Errorf("the local server did not start in 15 seconds; its log is %s", logs)
		case <-time.After(20 * time.Millisecond):
		}
	}
}
