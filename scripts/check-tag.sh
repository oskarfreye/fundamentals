#!/usr/bin/env bash
# Checks a release tag <name>-v<version> and prints <name> alone on stdout when it holds: the folder
# packages/<name> has a manifest of that version, and the tagged commit is on origin/main. It only
# reads git and the manifest. Every complaint goes to stderr.
set -eu

fail() {
  echo "check-tag.sh: $1" >&2
  exit 1
}

[ "$#" -eq 1 ] || fail "usage: scripts/check-tag.sh <name>-v<version>"
tag=$1
root=$(cd "$(dirname "$0")/.." && pwd)

case "$tag" in
  *-v*) ;;
  *) fail "tag $tag is not of the form <name>-v<version>" ;;
esac
name=${tag%%-v*}
version=${tag#*-v}
case "$name" in
  "" | *[!a-z0-9_]*) fail "tag $tag names no package folder: <name> takes a-z, 0-9 and _ only" ;;
esac

manifest="$root/packages/$name/rattlebell.json"
[ -f "$manifest" ] || fail "tag $tag: packages/$name/rattlebell.json does not exist"

manifest_version=$(node -e 'process.stdout.write(String(require(process.argv[1]).version))' "$manifest")
[ "$manifest_version" = "$version" ] ||
  fail "tag $tag: packages/$name/rattlebell.json has the version $manifest_version, not $version"

commit=$(git -C "$root" rev-parse --verify --quiet "refs/tags/$tag^{commit}") ||
  fail "tag $tag does not exist in this clone"
git -C "$root" merge-base --is-ancestor "$commit" origin/main ||
  fail "tag $tag: its commit $commit is not on origin/main"

echo "$name"
