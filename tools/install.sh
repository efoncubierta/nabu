#!/bin/sh
# Installs Nabu for whoever runs it: two programs in ~/.local/bin, without sudo. It changes nothing else.
#   NABU_TO=<folder>   somewhere else      NABU_FROM=<address or folder>   where the files of the release are
set -eu
from=${NABU_FROM:-@FROM@} to=${NABU_TO:-$HOME/.local/bin}
say() { echo "$*" >&2; }
fail() { say "nabu: $*"; exit 1; }
case $(uname -s) in Linux) os=linux ;; Darwin) os=darwin ;; *) fail "there is no build for $(uname -s). On Windows, use it inside WSL" ;; esac
case $(uname -m) in arm64 | aarch64) arch=arm64 ;; x86_64 | amd64) arch=amd64 ;; *) fail "there is no build for $(uname -m)" ;; esac
file=nabu-@VERSION@-$os-$arch.tar.gz
at=$(mktemp -d)
trap 'rm -rf "$at"' EXIT
get() {
	case $from in
	http://* | https://*)
		if command -v curl >/dev/null; then curl -fsSL -o "$at/$1" "$from/$1"
		elif command -v wget >/dev/null; then wget -qO "$at/$1" "$from/$1"
		else fail "it needs curl or wget"; fi ;;
	*) cp "$from/$1" "$at/$1" ;;
	esac || fail "$from/$1 could not be read"
}
get "$file"
get SHA256SUMS
want=$(grep " $file\$" "$at/SHA256SUMS" | cut -d' ' -f1)
is=$(if command -v sha256sum >/dev/null; then sha256sum "$at/$file"; else shasum -a 256 "$at/$file"; fi | cut -d' ' -f1)
[ -n "$want" ] && [ "$want" = "$is" ] || fail "$file is not what was published. Nothing was installed"
mkdir -p "$to"
tar -xzf "$at/$file" -C "$at"
# A program that is running can't be written over, but it can be replaced.
for p in nabu nabu-server; do cp "$at/nabu/$p" "$to/$p.new" && chmod 755 "$to/$p.new" && mv -f "$to/$p.new" "$to/$p"; done
say "nabu @VERSION@ is in $to."
say
case ":$PATH:" in *":$to:"*) ;; *)
	case ${SHELL:-} in */zsh) rc='~/.zshrc' ;; */bash) rc='~/.bashrc' ;; *) rc='~/.profile' ;; esac
	say "First, so that the terminal finds it, now and later:"
	say "  export PATH=\"$to:\$PATH\"; echo 'export PATH=\"$to:\$PATH\"' >> $rc"
	say ;;
esac
say "Begin with:"
say "  nabu new my-talk"
