# @rattlebell/hex

Hexadecimal text of bytes and back: base16 of RFC 4648, section 8. `encode` writes lower case, `encode_upper` upper
case, and `decode` takes both. Bad input is an `Err`, never a panic, and no function does IO.

Built without proofs so far: its functions are partial, so a `#[total]` caller cannot call them yet.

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
