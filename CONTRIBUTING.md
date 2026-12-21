# Contributing

Each package follows the rules below. They exist so that every package can later take its proofs without a change of
shape. `docs/GUIDE.md` of the Rattle repository and the README of its Rust dialect
(`tests/dialect/README.md`) explain the terms.

## The rules of a package

1. **A plain Rattle root, the code in dialect modules.** `src/lib.rt` is plain Rattle and holds only the crate doc,
   `mod` lines, and `pub use` lines. Every other module starts with `#![dialect(Rust)]`. A plain root keeps the crate
   confined, so it can do no IO; the dialect keeps overflow, index, and cast checked at run time, which leaves no proof
   goal. No function is marked `#[unconfined]`. Every function is therefore partial, and the package README says so in
   one line.
2. **Lawful traits on every public type.** In the dialect, `PartialEq`, `Eq`, `PartialOrd`, `Ord`, and `Hash` are the
   loose traits, which meet no lawful bound. Import them from `std::lang::rust::native` and derive them; write no impl of
   them by hand, since a handwritten lawful impl owes a proof. No loose collection (the dialect's `HashMap`,
   `BTreeMap`, sets, heap) is part of a public type. Where the compiler takes no lawful derive, such as for a type that
   holds an `f64`, the package README names it.
3. **No `unsafe`, no dependency outside `std` and sibling packages, and bad input is an `Err`** of an error enum of
   the package, never a panic. A parser bounds its work against hostile input.
4. **Tests live in `tests/src/<name>.rt`**, outside the package folder, since a pack takes every allowed file below
   it. Its `pub fn run()` checks known answers from the RFC or the standard of the format, and calls the helpers of
   `tests/src/lawful.rt` with each public type, so the build refuses a type that is only loose.
5. **No `proof` key in a manifest** until a verified build accepted that version.
6. **No `minimumReleaseAgeExclude` in any manifest.** bell reads it only in the root of an install, and every package
   reaches the build here by path. The README shows the line a project of a user adds.
7. **Versions start at 0.1.0.** Under 0.x a minor may break.

Every public item has a doc comment. A package that depends on a sibling takes it by path and by version, such as
`{ "path": "../sha2", "version": "^0.1.0" }`, since a publish needs the version.

## Adding a package

`scripts/check.sh` fails until all of these stand:

- `packages/<name>/` with `rattlebell.json` (name `rattlebell__<name>`, version `0.1.0`, license `Apache-2.0`, the
  repository, keywords), `LICENSE` with the bytes of the root `LICENSE`, `README.md`, and `src/lib.rt`.
- In `tests/rattlebell.json`, the dependency `"rattlebell__<name>": { "path": "../packages/<name>" }`, then
  `bell install` in `tests/` to renew the lock.
- In `tests/src/main.rt`, the line `mod <name>;` and the call `<name>::run();`, and the module `tests/src/<name>.rt`.

## The smallest example

`packages/hex` with its tests is the smallest package that follows every rule, and the build checks it:

- `packages/hex/rattlebell.json`: the manifest of a package, with no `rattle`, `proof`, or `minimumReleaseAgeExclude`.
- `packages/hex/src/lib.rt`: a plain Rattle root with only the crate doc, `mod codec;`, and the `pub use` line (rule 1).
- `packages/hex/src/codec.rt`: the code in the dialect; the lawful derives on the public error enum through
  `std::lang::rust::native` (rule 2); bad input as an `Err` with the fields a caller needs, and `Display` for it
  (rule 3); a doc comment on every public item.
- `packages/hex/README.md`: what it is, one example, the API, and the line that it is built without proofs so far.
- `tests/src/hex.rt`: the known answers of the RFC, the edge cases, each error with its fields, and the calls of the
  helpers of `tests/src/lawful.rt` with the public type (rule 4).
