# Third-Party Notices & Scripture Attributions

This document lists the licensing and provenance of the software, fonts, and bundled scripture datasets included in **Stream of Time**.

## Application Software & Original Content

The Stream of Time application source code, Docker packaging, Unraid Community Applications templates, documentation, and original timeline/chronology prose are licensed under the [MIT License](LICENSE).

Copyright (c) 2026 DDYBDAHL.

---

## Bundled Bible Translations (`scripture/bibles/`)

Only public-domain English Bible translations are bundled in this public repository. Modern copyrighted translations (e.g. NIV, ESV, NLT, NASB, CSB) are intentionally excluded.

| File | Translation | Status / License | Notes |
| --- | --- | --- | --- |
| `scripture/bibles/bsb.json` | Berean Standard Bible (BSB) | Public Domain | Dedicated to the public domain as of April 30, 2023; produced in cooperation with Bible Hub, Discovery Bible, unfoldingWord, Bible Aquifer, OpenBible.com, and the Berean Bible Translation Committee ([BereanBible.com](https://berean.bible/)). |
| `scripture/bibles/web.json` | World English Bible (WEB) | Public Domain | Dedicated to the public domain by its translators. |
| `scripture/bibles/asv.json` | American Standard Version (1901) | Public Domain | Published in 1901; in the public domain in the United States and worldwide. |
| `scripture/bibles/kjv.json` | King James Version (KJV) | Public Domain (US) | Public domain in the United States. |

---

## Bundled Quran Texts (`scripture/quran/`)

| File | Text / Translation | Source | License |
| --- | --- | --- | --- |
| `scripture/quran/pickthall.json` | *The Meaning of the Glorious Koran* (1930), Marmaduke Pickthall | [Tanzil Project](https://tanzil.net/trans/en.pickthall) | Public Domain (published 1930; author died 1936). |
| `scripture/quran/itani.json` | *Quran in Modern English*, Talal Itani ([ClearQuran.com](https://clearquran.com)) | [Tanzil Project](https://tanzil.net/trans/en.itani) / [ClearQuran.com](https://clearquran.com/download/) | Creative Commons Attribution-NoDerivatives 4.0 International (**CC BY-ND 4.0**), with the author's explicit additional permissions allowing format conversion, storage, combining with other content, and distribution (non-commercial or commercial) provided wording is preserved unchanged and credit is given to ClearQuran.com. **Wording is preserved verbatim.** |
| `scripture/quran/arabic.json` | Tanzil Quran Text (Uthmani) | [Tanzil Project](https://tanzil.net/) | Copyright (C) Tanzil Project. Licensed under Creative Commons Attribution 3.0 (**CC BY 3.0**). **Text is preserved verbatim.** |

---

## Bundled Fonts

- **Source Sans 3** (`@fontsource/source-sans-3`) — SIL Open Font License 1.1 (OFL-1.1).
- **Source Serif 4** (`@fontsource/source-serif-4`) — SIL Open Font License 1.1 (OFL-1.1).

---

## Bundled Map Data

- **Natural Earth 1:50m Countries & Land** (`world-atlas`) — Public Domain ([Natural Earth](https://www.naturalearthdata.com/)). Used offline for the Historical Atlas coastline basemap and optional modern country border reference overlay.
- **topojson-client** — ISC License. Used client-side to decode the bundled TopoJSON landmass and border geometry.
- **Historical rivers, lakes, ancient trade roads, mountains, deserts, labels, and site gazetteer** (`src/data/atlas-geography.ts`, `src/data/places.ts`) — Original curated data licensed under the MIT License with this repository.
- **Optional online basemap tiles** — Esri World Topo Map and Esri World Imagery (`server.arcgisonline.com`). Requested only when a user switches the atlas style from Classic to Topography or Satellite; falls back cleanly to the offline Classic Atlas when unavailable.

---

## Open-Source Dependencies

All runtime and build dependencies listed in `package.json` / `package-lock.json` are distributed under their respective permissive open-source licenses (MIT, ISC, Apache-2.0, MPL-2.0, OFL-1.1).
