# @rattlebell/args

The arguments of a command line as data. A `Spec` describes what a program takes: flags, options that take a value,
and how many positionals. `Spec::parse` reads the arguments into `Matches`, or answers a `ParseError` that names
the argument at fault. Bad input is an `Err`, never a panic, and no function does IO: nothing is printed, no
environment is read, and the program is never ended.

Built without proofs so far: its functions are partial, so a `#[total]` caller cannot call them yet.

## Example

```rust
use rattlebell__args::{ParseError, Spec};

let spec = Spec::new()
    .flag("verbose", Some('v'), "Print each file")
    .option("output", Some('o'), "DIR", "Write into DIR")
    .positionals("FILE", 1, None);

// A program passes `std::env::args().skip(1)`.
let arguments = ["-vv", "--output=out", "a.txt", "--", "-b.txt"].map(String::from);
let matches = spec.parse(arguments)?;
assert_eq!(matches.count("verbose"), 2);
assert_eq!(matches.value("output"), Some("out"));
assert_eq!(matches.positionals(), ["a.txt", "-b.txt"].map(String::from));

assert_eq!(
    spec.parse([String::from("-x")]),
    Err(ParseError::UnknownOption {
        index: 0,
        argument: String::from("-x"),
        option: String::from("-x"),
    })
);
```

## Forms

- `--flag` and `-f`; a flag given again counts again.
- `--name value`, `--name=value`, `-o value`, and `-ovalue`; an option given again collects its values in order.
- A cluster of short letters, `-abc`, each a flag until one is an option, which takes the rest of the cluster as its
  value, or the next argument when the cluster ends with it: `-vo out` and `-voout` alike.
- `--` ends the options: every argument after it is a positional. A lone `-` is a positional.
- An option without an attached value takes the next argument whatever it holds, so `--output --verbose` gives
  `--output` the value `--verbose`.

## API

- `Spec`, with the lawful `Eq`, `Ord`, and `Hash`:
  - `Spec::new() -> Spec`: takes no flag, no option, and no positional.
  - `Spec::flag(self, long: &str, short: Option<char>, help: &str) -> Spec`
  - `Spec::option(self, long: &str, short: Option<char>, value_name: &str, help: &str) -> Spec`
  - `Spec::positionals(self, name: &str, min: usize, max: Option<usize>) -> Spec`: `None` takes any number.
  - `Spec::parse<I: IntoIterator<Item = String>>(&self, arguments: I) -> Result<Matches, ParseError>`: the arguments
    without the program name, so `std::env::args().skip(1)`.
  - `Spec::usage(&self, program: &str) -> String`: a usage line and one line per flag and option with its help, in
    the order declared.
- `Matches`, with the lawful `Eq`, `Ord`, and `Hash`; a name is the long name without `--`:
  - `is_set(&self, long: &str) -> bool` and `count(&self, long: &str) -> usize`: whether and how often a flag was given.
  - `value(&self, long: &str) -> Option<&str>`: the last value of an option.
  - `values(&self, long: &str) -> &[String]`: every value of an option, in order.
  - `positionals(&self) -> &[String]`: the positionals, in order.
- `ParseError`, with `Display` and the lawful `Eq`, `Ord`, and `Hash`; `index` counts the arguments from 0, and
  `argument` is the argument as written:
  - `UnknownOption { index, argument, option }`: `option` is the undeclared `--name` or `-x`.
  - `MissingValue { index, argument, option }`: an option is the last argument.
  - `UnexpectedValue { index, argument, option }`: a flag given a value, as `--verbose=yes`.
  - `TooFewPositionals { min, found }`: fewer positionals than `min` at the end.
  - `TooManyPositionals { index, argument, max }`: the first positional past `max`.

## Limits

- No subcommands in this version, no default values, no required options, and no typed values: a value is the
  `String` as given, which the caller parses.
- The arguments are `String`, so an argument that is not UTF-8 is the caller's to refuse or convert:
  `std::env::args` panics on one, and `std::env::try_args()` answers an `Err` instead.
- A `ParseError` carries the argument as typed, and `Display` prints it: do not log the error text of a command line
  that can hold a secret, and print its `option` and `index` instead.
- A long name is taken whole, never abbreviated.
- `-o=val` gives `-o` the value `=val`, as getopt does.
- `-v=x` for a flag `v` reads `=` as the next letter of the cluster and answers `UnknownOption` for `-=`.
- `Matches` is read by name, so a misspelled name reads as never given: 0 or `None`.
- A long name and a short letter each stay with the first declaration that has them, as the doc of `Spec` says:
  `flag` and `option` ignore a declaration whose long name is declared already, and drop a letter that is.
- The first argument that does not fit ends the parse. The work is linear in the length of the arguments times the
  number of declarations, and the matches hold no more than the arguments.

## License

Apache License 2.0, see [LICENSE](LICENSE).
