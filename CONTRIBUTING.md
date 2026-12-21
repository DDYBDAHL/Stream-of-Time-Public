# Contributing to Stream of Time

Thank you for helping improve **Stream of Time**! Whether you are fixing a typo, adding a historical event or folk story, or improving accessibility and tests, this guide covers the repository conventions.

## Local Development

```bash
npm install
npm run dev          # Starts Vite dev server on http://localhost:8080
npm test             # Runs all unit and data-integrity tests
npm run typecheck    # Runs tsc --noEmit
npm run build        # Production build (web + server)
npm run android:web  # Builds the Capacitor Android web bundle
```

Please make sure `npm test`, `npm run typecheck`, and `npm run build` pass before opening a pull request.

## Adding Timeline Records

Timeline records live in four files under `src/data/`:

- [`src/data/timeline.ts`](src/data/timeline.ts) — biblical patriarchs, figures, core events, nations, and the 66 Bible books.
- [`src/data/kingdom.ts`](src/data/kingdom.ts) — judges and divided-kingdom monarchs.
- [`src/data/history.ts`](src/data/history.ts) — extra-biblical world history and archaeology anchors (`scope: "world"`).
- [`src/data/folklore.ts`](src/data/folklore.ts) — myths, ancient epics, wisdom traditions, and folk stories (`scope: "folklore"`).

### Editorial Voice & Dating Rules

- **Be candid about uncertainty.** When a date is traditional, reconstructed, or disputed (for example Ussher vs. Assyrian-aligned dates, or a legend's setting vs. its earliest surviving manuscript), say so directly in the `summary` instead of silently changing the year.
- **Keep `scope` accurate:**
  - `"biblical"` (default) — events, people, reigns, and books directly in the 66-book Protestant canon.
  - `"world"` — dated world history, science, translation history, and archaeology.
  - `"folklore"` — ancient epics, mythology, fables, and folk stories (rendered with dashed italic styling and a `Myth & folklore` badge).
- **Use normalized citations** in `refs` (e.g., `"Gen.12.1-9"`, `"2Kgs.25.1-21"`), and ensure every `relatedIds` entry points to an existing record ID. Our test suite in [`src/lib/timeline-filters.test.ts`](src/lib/timeline-filters.test.ts) validates every `refs`, `surahRefs`, `beats`, and `relatedIds` entry automatically.
- **Years:** Negative numbers are BC (`-4004` = 4004 BC, `-1` = 1 BC). Positive numbers are AD (`33` = AD 33). Never use year `0`.

## Scripture Translations & Copyright Policy

This public repository bundles **only public-domain and openly licensed scripture texts**.

- **Do NOT submit copyrighted modern Bible translations** (NIV, ESV, NLT, NASB, CSB, NKJV, etc.), even behind a terms screen or click-through prompt. Publishers do not permit redistributing copyrighted scripture files in public repositories.
- Currently bundled public-domain Bibles: **BSB**, **WEB**, **ASV (1901)**, and **KJV**.
- Optional copyrighted translation integrations can instead be built against server-side licensed APIs (see [`src/lib/bible/licensed-hook.ts`](src/lib/bible/licensed-hook.ts)) using operator-supplied API keys stored outside Git.
- Always update [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) when adding any openly licensed dataset, font, or text.

## License

By contributing, you agree that your contributions will be licensed under the repository's [MIT License](LICENSE).
