# Stream of Time

A synchronological Bible and history study chart, from creation to the late 1800s. Colored bands carry patriarchs, Israel, Judah, and the empires, with lifespans and reigns you can click—plus toggleable **world history** anchors and **myths, epics & folklore** (Gilgamesh, Homer, King Arthur, Beowulf, Norse Eddas, and more). A public-domain Bible reader (**BSB, WEB, ASV, and KJV**) and optional side-by-side Quran translations (Talal Itani and Marmaduke Pickthall, plus Tanzil Uthmani Arabic) sit beside the map, alongside comparative Quranic parallel tabs on matching figures and events.

- **Guided Journeys:** Fifteen categorized interactive tours (Bible studies, world history & archaeology, and comparative traditions) with step-level reflection prompts and one-click note capture.
- **Thematic Bible Reading Plans:** Eight curated multi-chapter study tracks with local progress tracking, timeline context, reflection questions, and shareable `?plan=` links.
- **Bible Study Note Templates:** Seven structured note outlines (S.O.A.P., Inductive, Historical Context, Character Study, Bible & Quran Comparison, Small Group Outline, and Psalm/Wisdom Meditation) with automatic passage linking.
- **Shareable Deep Links:** Copy direct links to any person/event, side-by-side comparison (`?record=david&compare=confucius`), pinned time slice (`?year=-480`), passage (`?passage=Gen.1.1&t=BSB`), reading plan (`?plan=foundations-in-7&day=1`), or guided journey.
- **Why These Dates? Chronology Guide:** Explains how the Ussher / Hebrew-text spine interacts with Assyrian-aligned reigns, archaeology, and folklore instead of hiding disagreements.
- **Offline Local Query Engine:** Ask a question and the local query engine answers directly from the chart’s chronology, kinship, and notes — no API key required.

## Run Locally

```bash
npm install
npm run dev
```

## Self-Hosting (Unraid & Community Applications)

Stream of Time includes built-in SQLite accounts with admin approval, multi-device study sync, optional Cloudflare Access header support, optional local AI integration (Ollama, LiteLLM, SearXNG), and an installable iOS/Android PWA (`Add to Home Screen`).

- **Unraid Community Applications template repo:** [`DDYBDAHL/unraid-templates`](https://github.com/DDYBDAHL/unraid-templates) (mirrored in [`templates/stream-of-time.xml`](templates/stream-of-time.xml) and [`ca_profile.xml`](ca_profile.xml)).
- **Container image:** `ghcr.io/ddybdahl/stream-of-time-public:latest`
- **Full setup & hardening guide:** See [UNRAID.md](UNRAID.md) for Unraid installation, manual template XML installation, Cloudflare Tunnel / Proxy hardening, and account management.

## Docker

Run locally with Docker Compose (persists SQLite data in `./data`):

```bash
INVITE_CODE=family-code docker compose up --build
```

Or build and run directly with Docker:

```bash
docker build -t stream-of-time .
docker run --rm -p 8080:8080 -v stream_data:/app/data -e INVITE_CODE=family-code stream-of-time
```

Open `http://localhost:8080`.

## Contributing

Contributions—new historical events, folk stories, accessibility fixes, and tests—are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, timeline record conventions, editorial guidelines, and our scripture licensing policy.

## Scripture Translations & Attribution

This public repository bundles only public-domain and openly licensed scripture texts (copyrighted modern translations are intentionally excluded):

- **Bible:** Berean Standard Bible (BSB, Public Domain), World English Bible (WEB, Public Domain), American Standard Version 1901 (ASV, Public Domain), King James Version (KJV, Public Domain in the US).
- **Quran (English):**
  - *Quran in Modern English* by Talal Itani ([ClearQuran.com](https://clearquran.com)) — CC BY-ND 4.0 (verbatim, with author's explicit permissions for format conversion and redistribution).
  - *The Meaning of the Glorious Koran* (1930) by Marmaduke Pickthall — Public Domain.
- **Quran (Arabic):** Tanzil Quran Text (Uthmani) from the [Tanzil Project](https://tanzil.net) — CC BY 3.0 (verbatim).
- **Custom JSON Translations (Bring Your Own):** Users can import their own Bible (e.g., ESV, NLT) or Quran JSON files privately into browser/device IndexedDB (`+ Add / manage JSON…` in the translation picker), and self-hosting admins can upload shared translations under **Admin Console → Scripture** or drop `.json` files into `/app/data/scripture/bibles/` and `/app/data/scripture/quran/` (see [UNRAID.md](UNRAID.md)).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full notices and [LICENSE](LICENSE) for the MIT License covering the application code, templates, and documentation.
