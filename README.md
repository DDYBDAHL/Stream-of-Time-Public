# Stream of Time

A synchronological Bible and history study chart, from creation to the late 1800s. Colored bands carry patriarchs, Israel, Judah, and the empires, with lifespans and reigns you can click. A public-domain Bible reader (WEB, ASV, and KJV) and optional side-by-side Quran translations (Talal Itani and Marmaduke Pickthall, plus Tanzil Uthmani Arabic) sit beside the map, alongside comparative Quranic parallel tabs on matching figures and events. Ask a question and the local query engine answers directly from the chart’s chronology, kinship, and notes — no API key required.

The chart follows the Ussher / Hebrew-text tradition. When a date is disputed, the note says so instead of quietly changing the year.

## Run Locally

```bash
npm install
npm run dev
```

## Self-Hosting (Unraid & Community Applications)

Stream of Time includes built-in SQLite accounts with admin approval, multi-device study sync, optional Cloudflare Access header support, optional local AI integration (Ollama, LiteLLM, SearXNG), and an installable iOS/Android PWA (`Add to Home Screen`).

- **Unraid Community Applications template:** [`templates/stream-of-time.xml`](templates/stream-of-time.xml) (with repository profile [`ca_profile.xml`](ca_profile.xml)).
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

## Scripture Translations & Attribution

This public repository bundles only public-domain and openly licensed scripture texts (copyrighted modern translations are intentionally excluded):

- **Bible:** World English Bible (WEB, Public Domain), American Standard Version 1901 (ASV, Public Domain), King James Version (KJV, Public Domain in the US).
- **Quran (English):**
  - *Quran in Modern English* by Talal Itani ([ClearQuran.com](https://clearquran.com)) — CC BY-ND 4.0 (verbatim, with author's explicit permissions for format conversion and redistribution).
  - *The Meaning of the Glorious Koran* (1930) by Marmaduke Pickthall — Public Domain.
- **Quran (Arabic):** Tanzil Quran Text (Uthmani) from the [Tanzil Project](https://tanzil.net) — CC BY 3.0 (verbatim).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full notices and [LICENSE](LICENSE) for the MIT License covering the application code, templates, and documentation.
