# fundamentals

The first-party library packages of [rattlebell.com](https://rattlebell.com) for the language Rattle: what a new Rattle
program needs on day one and `std` lacks. Each folder of `packages/` is one package, published under the scope
`rattlebell` as `@rattlebell/<folder>`; its crate name is `rattlebell__<folder>`.

## State

- **Built without proofs so far.** bell runs only the unproved build of Rattle today, so no theorem covers this code.
  Every function is partial: a checked overflow, index, or cast may abort it, so a `#[total]` caller cannot call it
  yet. Contracts and proofs come with the verified build, as later versions of each package.
- **Nothing is published yet.**
- **Versions start at 0.1.0.** Under 0.x a minor version may break the API.

## Using a package before it is 72 hours old

bell holds back a version younger than 72 hours. To take these packages at once, add this line to the root manifest
of your project, the `rattlebell.json` you run `bell install` in:

```json
"minimumReleaseAgeExclude": ["rattlebell__*"]
```

Inside this repository every package reaches the build by path, so the hold never applies here.

## Layout

| Path                  | What it holds                                                            |
| --------------------- | ------------------------------------------------------------------------ |
| `packages/<name>`     | one package: its manifest, `LICENSE`, `README.md`, and `src/`            |
| `tests`               | `fundamentals_tests`, the one private test program of every package       |
| `tests/src/<name>.rt` | the checks of one package against known answers                          |
| `scripts/check.sh`    | the one check, the same on a machine and in CI                           |
| `package.json`        | pins bell as a dev dependency, so every machine and CI run the same bell |
| `.tool-versions`      | pins Node.js and pnpm                                                    |

`tests/rattlebell.json` pins the Rattle toolchain of the whole repository, and `tests/rattlebell.lock` its integrity.
`bell toolchain install <commit>` in `tests/` renews the pin.

## Checking it on your machine

You need Node.js and pnpm in the versions of `.tool-versions`, and Docker on any machine that is not x86-64 Linux,
since the compiler and the test program run in a container there.

```sh
pnpm install --frozen-lockfile
pnpm run check
```

`pnpm-lock.yaml` holds the integrity of bell. `pnpm-workspace.yaml` exempts that exact bell version from the minimum
release age of pnpm, which holds back a version younger than a day; the line can go once bell is older than that.

`scripts/check.sh` checks that every package is wired into the test program and carries the root `LICENSE`, packs
each package with the local rules of a publish, then builds the test program in `tests/` and runs it. Exit 0 is a
pass. bell runs no `#[test]` functions, so the tests are a program: the first failed assertion ends it.

## Releasing a package

1. Raise the version in `packages/<name>/rattlebell.json` and merge that to `main`.
2. Tag the commit on `main` with `<name>-v<version>`, such as `hex-v0.1.0`, and push the tag.
3. `.github/workflows/publish.yml` runs the check of CI, then, in the environment `release`, checks the tag with
   `scripts/check-tag.sh` and runs `bell publish` in the package folder. No token is stored: bell publishes through the
   trusted publisher of the package.

A package publishes after the siblings it depends on, since a publish refuses a dependency with no published version in
its range: sha2 before hmac.

## What the owner sets up once per package

- On rattlebell.com, a trusted publisher of the package that names the repository `rattlebell/fundamentals`, the
  workflow `publish.yml`, and the environment `release`.
- On GitHub, once for the repository: the environment `release`, guarded by a required reviewer.

## License

Apache License 2.0, see [LICENSE](LICENSE). Each package carries its own copy.
