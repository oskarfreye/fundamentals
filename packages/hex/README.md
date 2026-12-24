# @rattlebell/hex

Hexadecimal text of bytes and back: base16 of RFC 4648, section 8. `encode` writes lower case, `encode_upper` upper
case, and `decode` takes both. Bad input is an `Err`, never a panic, and no function does IO.

## What is proven

`bell check` proves these claims, which the contracts in `src/codec.rt` state in the words of `specs/Lib.antt`:

- Every function is total: none panics and each ends, so a `#[total]` caller can call them.
- `encode` and `encode_upper` return exactly the two digits of each byte, the high one first, in their case.
- `decode` returns the bytes of a text of even length that holds only digits. For any other text it returns the error
  that fits, with the length of the text, or with its first byte that is no digit and the index of that byte.
- `Display` of `DecodeError` writes exactly the text of the error for a plain `{}`, and fails only when its writer does.

`lemmas/Laws.antt` holds what follows for the proofs of a caller, such as that `decode` gives back the bytes `encode`
wrote. Import it from `Rattle.rattlebell__hex.specs.Lemmas.Laws`.

Not proven: the text `Display` writes for a hole with options such as `{:>60}`, the text `Debug` writes, and that the
memory suffices.

## Example

```rust
use rattlebell__hex::{decode, encode, DecodeError};

assert_eq!(encode(b"foobar"), "666f6f626172");
assert_eq!(decode("666F6F"), Ok(b"foo".to_vec()));
assert_eq!(decode("0g"), Err(DecodeError::InvalidDigit { index: 1, byte: b'g' }));
```

## API

- `encode(bytes: &[u8]) -> String`: two lower-case digits per byte.
- `encode_upper(bytes: &[u8]) -> String`: two upper-case digits per byte.
- `decode(text: &str) -> Result<Vec<u8>, DecodeError>`: the bytes of a text of `0-9`, `a-f`, `A-F`.
- `DecodeError`, with `Display` and the lawful `Eq`, `Ord`, and `Hash`:
  - `OddLength { length }`: the text has an odd number of bytes; checked before any digit.
  - `InvalidDigit { index, byte }`: the first byte that is no digit, and its index in the text.

## License

Apache License 2.0, see [LICENSE](LICENSE).
