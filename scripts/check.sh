#!/usr/bin/env bash
# The check of the repository that builds and tests, the same on a machine and in CI, with no
# argument: the tests of the release scripts in scripts/release pass; every package is wired into the
# test program, carries the root LICENSE, and passes the local rules of a publish; then the test
# program builds and runs. Exit 0 is a pass. scripts/check-verified-build.sh is the other check.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
bell="$root/node_modules/.bin/bell"

finish() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "check.sh: step \"$step\" failed" >&2
  fi
  exit "$status"
}
trap finish EXIT

fail() {
  echo "check.sh: $1" >&2
  exit 1
}

step="test the release scripts"
node --test "$root"/scripts/release/*.test.mjs

step="find bell"
[ -x "$bell" ] || fail "no bell at node_modules/.bin/bell: run pnpm install --frozen-lockfile"

step="read the image bell builds in"
# The distroless image the test program runs in where the machine cannot run it. No command of bell
# prints it, so it is read from the code of the installed bell.
runner_image=$(sed -nE 's/^[[:space:]]*COMPILER_CONTAINER_IMAGE = "(.*)";$/\1/p' \
  "$root/node_modules/rattlebell/dist/bell.mjs")
[ -n "$runner_image" ] || fail "the installed bell names no COMPILER_CONTAINER_IMAGE"

step="wire every package into the test program"
for dir in "$root"/packages/*/; do
  [ -d "$dir" ] || continue
  name=$(basename "$dir")
  node -e '
    const [manifest, name] = process.argv.slice(1);
    const dependency = (require(manifest).dependencies ?? {})["rattlebell__" + name];
    process.exit(dependency?.path === "../packages/" + name ? 0 : 1);
  ' "$root/tests/rattlebell.json" "$name" ||
    fail "packages/$name: tests/rattlebell.json has no dependency rattlebell__$name with the path ../packages/$name"
  # The whole line as main writes it, so a call in a comment or of a longer name does not count. The build
  # refuses the call without its mod line.
  grep -Fqx "    $name::run();" "$root/tests/src/main.rt" ||
    fail "packages/$name: tests/src/main.rt does not call $name::run(); on a line of its own"
done

step="compare each package LICENSE with the root LICENSE"
for dir in "$root"/packages/*/; do
  [ -d "$dir" ] || continue
  cmp -s "$root/LICENSE" "$dir/LICENSE" ||
    fail "packages/$(basename "$dir")/LICENSE is missing or differs from the root LICENSE"
done

# Packs each package in memory and checks it by the rules of a publish, with no login, no request, and no file.
step="check each package as a publish would"
for dir in "$root"/packages/*/; do
  [ -d "$dir" ] || continue
  (cd "$dir" && "$bell" publish --dry-run)
done

cd "$root/tests"
step="bell toolchain install"
"$bell" toolchain install
step="bell install"
"$bell" install
step="bell build"
"$bell" build

step="run the test program"
build="$root/tests/.rattlebell/build"
if [ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ]; then
  "$build/fundamentals_tests"
else
  docker run --rm --platform linux/amd64 --network none \
    --volume "$build:/build:ro" "$runner_image" /build/fundamentals_tests
fi
echo "check.sh: every package passed"
