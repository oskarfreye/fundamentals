#!/usr/bin/env bash
# The verified build of every package and of the test program: bell check in the image rattlebell.com checks a
# published version in, with the bell and the Bazel of that image. It needs Docker on an x86-64 machine with AVX2,
# and the network. The checkout is mounted read-only: the build runs on a copy inside the container, with
# tests/rattlebell.lock as it is committed. The arguments go to bell check, and once the installs are through, the
# exit status is the one of bell check, which https://rattlebell.com/docs/checking explains under "Exit status".
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)

# ghcr.io/rattlebell/checker at its tag 0.1.2. No page names the digest the registry pins, so renew this copy with
# each newer tag of the image, and read "The verified build" in CONTRIBUTING.md again with the bell it brings.
checker_image="ghcr.io/rattlebell/checker@sha256:9f3c6e2e066d06b8dfd6108c7b5e5af178d397ad81385ded93b2f3f54484b47c"

# exec makes bell the process that Ctrl-C reaches, so it still reports what it decided.
docker run --rm --init --platform linux/amd64 --user checker --env HOME=/home/checker \
  --volume "$root:/fundamentals:ro" --workdir /home/checker --entrypoint sh "$checker_image" -euc '
    mkdir project
    cp -R /fundamentals/packages /fundamentals/tests project/
    find project -name .rattlebell -prune -exec rm -rf {} +
    cd project/tests
    bell toolchain install --proof-kit --frozen-lockfile
    bell install --frozen-lockfile
    exec bell check "$@"
  ' sh "$@"
