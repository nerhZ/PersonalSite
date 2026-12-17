#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ -f "$HOME/.config/lymbery-dev/deploy.env" ]; then
	set -a
	# shellcheck disable=SC1091
	. "$HOME/.config/lymbery-dev/deploy.env"
	set +a
fi

: "${WEB_ROOT:?Set WEB_ROOT in the environment or ~/.config/lymbery-dev/deploy.env}"

if [[ "$WEB_ROOT" != /* || "$WEB_ROOT" == "/" ]]; then
	echo "WEB_ROOT must be an absolute path other than /" >&2
	exit 1
fi
WEB_ROOT="${WEB_ROOT%/}"
if [[ -z "$WEB_ROOT" || "$WEB_ROOT" == "/" ]]; then
	echo "WEB_ROOT must be an absolute path other than /" >&2
	exit 1
fi

export PATH="$HOME/.bun/bin:$PATH"
umask 022

RELEASES_DIR="$WEB_ROOT/releases"
KEEP_RELEASES=5

bun run build

release="$RELEASES_DIR/$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$release"
cp -a build/. "$release"/

tmp="$WEB_ROOT/.current.new.$$"
ln -s "$release" "$tmp"
trap 'rm -f "$tmp"' EXIT
mv -Tf "$tmp" "$WEB_ROOT/current"
trap - EXIT

# Clean up old releases, keeping the most recent ones.
if [[ -d "$RELEASES_DIR" ]]; then
	release_dirs=()
	while IFS= read -r -d '' dir; do
		release_dirs+=("$dir")
	done < <(find "$RELEASES_DIR" -mindepth 1 -maxdepth 1 -type d -print0 | sort -z)
	if (( ${#release_dirs[@]} > KEEP_RELEASES )); then
		remove_count=$(( ${#release_dirs[@]} - KEEP_RELEASES ))
		for ((i = 0; i < remove_count; i++)); do
			rm -rf -- "${release_dirs[i]}"
		done
	fi
fi

echo "Deployed $release"
