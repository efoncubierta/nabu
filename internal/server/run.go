package server

import (
	"context"
	"crypto/rand"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/efoncubierta/nabu/internal/engine"
	"github.com/efoncubierta/nabu/internal/exports"
	"github.com/efoncubierta/nabu/internal/extend"
	"github.com/efoncubierta/nabu/internal/local"
	"github.com/efoncubierta/nabu/internal/store"
)

// Run is the nabu-server command.
func Run(ctx context.Context, source fs.FS, version string, args []string) error {
	f := flag.NewFlagSet("nabu-server", flag.ExitOnError)
	listen := f.String("listen", "127.0.0.1:4322", "address to listen on; port 0 takes a free one")
	works := f.String("folder", ".", "folder with styles, kits and sets of figures of your own, in packs/, kits/ and figures/")
	keep := f.Bool("workspaces", os.Getenv("NABU_WORKSPACES") != "off", "keep projects and kits; without it every request has to be complete. Also NABU_WORKSPACES=off")
	page := f.Bool("catalogue", os.Getenv("NABU_CATALOGUE") != "off", "have a page to look at everything in the server, which nabu catalogue opens; also NABU_CATALOGUE=off")
	data := f.String("data", local.Data(), "folder for what is saved; also NABU_DATA")
	fetch := f.Bool("fetch", false, "get the extensions of the settings that come from an address, and stop")
	idle := f.Duration("idle", 0, "stop after this long without a request; 0 never does")
	state := f.String("state", "", "file to write the address and token to, for the nabu command")
	from := f.String("source", os.Getenv("NABU_SOURCE"), "use the engine in this checkout of Nabu, to work on it")
	player := f.String("player", "", "write the player for web pages to this folder, and end")
	settings := f.String("config", os.Getenv("NABU_CONFIG"), "file with the settings, such as the extensions; also NABU_CONFIG")
	copied := f.String("copy", "", "copy what a folder keeps in SQLite to the database in NABU_DATABASE, and end. The folder stays as it is")
	healthy := f.Bool("healthy", false, "ask the server at -listen if it is well, and end; for containers")
	f.Parse(args)

	folder, err := filepath.Abs(*works)
	if err != nil {
		return err
	}
	if *from != "" {
		source = os.DirFS(*from)
	}
	if *player != "" {
		js, err := engine.New(source, folder).Player()
		if err != nil {
			return err
		}
		return errors.Join(os.MkdirAll(*player, 0o755), os.WriteFile(filepath.Join(*player, "player.js"), []byte(js), 0o644))
	}
	host, _, err := net.SplitHostPort(*listen)
	if err != nil {
		return err
	}
	if *healthy {
		_, port, _ := net.SplitHostPort(*listen)
		r, err := http.Get("http://127.0.0.1:" + port + "/healthz")
		if err != nil {
			return err
		}
		defer r.Body.Close()
		if r.StatusCode != 200 {
			return errors.New("not well: " + r.Status)
		}
		return nil
	}
	if *copied != "" {
		where := os.Getenv("NABU_DATABASE")
		if where == "" {
			return errors.New("-copy needs to know where to: NABU_DATABASE has the address of the database")
		}
		db, err := store.Open(ctx, where, "")
		if err != nil {
			return err
		}
		defer db.Close()
		n, err := db.Copy(ctx, *copied)
		if err != nil {
			return err
		}
		fmt.Printf("The database has everything that was in %s, with its versions. Documents: %d\n", *copied, n)
		return nil
	}
	public, token := !loopback(host), os.Getenv("NABU_TOKEN")
	if token == "" {
		token = rand.Text()
		if public { // everybody who can reach this address can try, so the token has to last and be found by the owner only
			if token, err = kept(*data, token); err != nil {
				return err
			}
		}
	}
	if *fetch {
		if *settings == "" {
			return errors.New("-fetch needs the settings: -config <file>")
		}
		return extend.Fetch(ctx, *settings, http.DefaultClient)
	}
	with := extend.New()
	if *settings != "" {
		if with, err = extend.Load(*settings, source); err != nil {
			return err
		}
	}
	var db *store.Store
	if *keep {
		if db, err = store.Open(ctx, os.Getenv("NABU_DATABASE"), *data); err != nil {
			return err
		}
		defer db.Close()
	}
	files, err := exports.OpenFiles(ctx, os.Getenv("NABU_FILES"), *data)
	if err != nil {
		return err
	}
	defer files.Close()
	l, err := net.Listen("tcp", *listen)
	if err != nil {
		return err
	}
	s := New(source, folder, *data, db, files, token, version, with)
	s.Public, s.Catalogue = public, *page
	defer s.Close()
	at := "http://" + l.Addr().String()
	if *state != "" {
		exe, _ := os.Executable()
		if err := local.Write(*state, local.State{URL: at, Token: token, PID: os.Getpid(), Build: local.Build(exe)}); err != nil {
			return err
		}
	} else {
		if public {
			_, port, _ := net.SplitHostPort(l.Addr().String())
			at = "http://localhost:" + port
		}
		fmt.Printf("Nabu answers at %s, for %s\nMCP is at %s/mcp\n", at, folder, at)
		for _, x := range with.Extensions {
			fmt.Printf("With %s %s\n", x.ID, x.Version)
		}
		if db == nil {
			fmt.Println("It keeps nothing but finished files, for an hour")
		} else if os.Getenv("NABU_DATABASE") != "" {
			fmt.Println("Projects are kept in PostgreSQL")
		} else {
			fmt.Println("Projects are kept in", filepath.Join(*data, "nabu.db"))
		}
		if os.Getenv("NABU_FILES") != "" {
			fmt.Println("Finished files are in", files.Where)
		}
		if os.Getenv("NABU_TOKEN") == "" && public {
			fmt.Println("The token to use it is in", filepath.Join(*data, "token"))
		} else if os.Getenv("NABU_TOKEN") == "" {
			fmt.Printf("\nexport NABU_URL=%s\nexport NABU_TOKEN=%s\n", at, token)
		}
	}
	h := &http.Server{Handler: s.Handler(), ReadHeaderTimeout: 10 * time.Second}
	ctx, stop := context.WithCancel(ctx)
	defer stop()
	go func() {
		tick := time.NewTicker(time.Second)
		defer tick.Stop()
		for ctx.Err() == nil {
			select {
			case <-ctx.Done():
			case <-tick.C:
				if *idle > 0 && s.Idle() > *idle {
					stop()
				}
			}
		}
		end, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		h.Shutdown(end)
	}()
	if err := h.Serve(l); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	if *state != "" {
		local.Remove(*state, os.Getpid())
	}
	return nil
}

// kept gives the token in the data folder, and puts one there the first time.
func kept(data, fresh string) (string, error) {
	path := filepath.Join(data, "token")
	if b, err := os.ReadFile(path); err == nil && len(strings.TrimSpace(string(b))) >= 16 {
		return strings.TrimSpace(string(b)), nil
	}
	return fresh, errors.Join(os.MkdirAll(data, 0o700), os.WriteFile(path, []byte(fresh+"\n"), 0o600))
}
