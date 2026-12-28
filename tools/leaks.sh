#!/usr/bin/env bash
# Looks for keys that somebody wrote down, in every commit there is. For the pipelines, on Linux: it brings gitleaks, and only the one we know.
set -euo pipefail
version=8.30.1 sum=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
at=$(mktemp -d); trap 'rm -rf "$at"' EXIT
curl -fsSL -o "$at/it.tgz" "https://github.com/gitleaks/gitleaks/releases/download/v$version/gitleaks_${version}_linux_x64.tar.gz"
echo "$sum  $at/it.tgz" | sha256sum -c --quiet
tar -xzf "$at/it.tgz" -C "$at" gitleaks
"$at/gitleaks" git --redact --no-banner --verbose .
