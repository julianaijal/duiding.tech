# Fonts

Self-hosted Schibsted Grotesk, so no request for the typeface leaves to a
third party. This keeps the promise on `/privacy/`.

| File | Range | Size |
|---|---|---|
| `SchibstedGrotesk-Latin.woff2` | Latin | ~46 KB |
| `SchibstedGrotesk-LatinExt.woff2` | Latin Extended | ~21 KB |

Both are variable fonts, weight axis 400 to 800, served through the
`@font-face` rules in `src/styles/tokens.css`. The Latin file is the only one a
page should preload; Latin Extended loads on demand through the matching
`unicode-range`.

## Source and licence

Both woff2 files come from the Schibsted Grotesk entry in
[google/fonts](https://github.com/google/fonts/tree/main/ofl/schibstedgrotesk)
and are licensed under the SIL Open Font License, Version 1.1. The copy of
that licence lives next to the fonts in `OFL.txt`. Upstream project:
<https://github.com/schibsted/schibsted-grotesk>.

To refresh the files:

```
curl -sSL 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400..800&display=swap' \
  -H 'User-Agent: Mozilla/5.0' -o /tmp/sg.css
```

Then download the two `fonts.gstatic.com` woff2 URLs the CSS points at and
copy them in. Re-fetch `OFL.txt` from
`https://raw.githubusercontent.com/google/fonts/main/ofl/schibstedgrotesk/OFL.txt`
if the licence text has moved on.
