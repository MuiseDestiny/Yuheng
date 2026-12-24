
## lmfpd-sdk 0.2.0

`vendor/lmfpd-sdk/` is pinned from the npm SDK distribution committed in
[KaranocaVe/magpie-fingerprint](https://github.com/KaranocaVe/magpie-fingerprint/tree/48a510c39b9f695a896123f1017673d87abbfb80/vendor/lmfpd-sdk),
revision `48a510c39b9f695a896123f1017673d87abbfb80`. Its source is
[Ikaleio/lm-detector](https://github.com/Ikaleio/lm-detector), published from
`1e58ed83c1cde17f88cba89560ad4d083042ae92`.

The runtime has local changes: `decompress` is exported for bounded reference
downloads and consistency checks; number parsing preserves complete signed,
decimal and exponent tokens, and accepts only integer values in the challenge's
1–355 range. Streaming token boundaries and raw numeric diagnostics use the
same parsing rule. Negative numbers and decimal fragments are no longer treated
as valid positive integers. Reference loading also validates scoring parameter
shapes, dimensions and finite values, and runs a bounded scoring check before a
snapshot can be installed. Malformed optional calibration bindings yield no
confidence instead of throwing. Challenge generation, request templates and
ranking formulas are unchanged. The upstream SDK version remains 0.2.0. The original
runtime SHA-256 with CRLF line endings is
`e8ad8d97eb8ed97cef084885e0e85274a7db28471c95dc1a46eda9919d4699f8`.
The same pinned upstream file downloaded with LF line endings has SHA-256
`3c17ea6400aa31e9b17d8e79977e8665832ac8c537946da4319af4ae40d1c368`.
