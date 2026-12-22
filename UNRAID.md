# Self-Hosting Stream of Time on Unraid + iOS PWA

Run **Stream of Time** on your Unraid server as a single lightweight container with built-in SQLite accounts, study-note sync across devices, and an iPhone/iPad Progressive Web App (no $99/yr Apple Developer account required).

---

## 1. Deploy on Unraid

### Option A — Unraid Community Applications (or Manual Template XML)

Once listed in Unraid Community Applications, open the **Apps** tab, search for **Stream-of-Time**, click **Install**, review the port/appdata/policy settings, and click **Apply**.

To use the template manually before/without CA listing, download [`templates/stream-of-time.xml`](templates/stream-of-time.xml) into `/boot/config/plugins/dockerMan/templates-user/` on your Unraid server, then select **Stream-of-Time** from the template dropdown under **Docker → Add Container**.

### Option B — Pull from GitHub Container Registry (recommended)

Pushing to `main` builds a multi-arch Docker image via [`.github/workflows/docker.yml`](.github/workflows/docker.yml) at:

```text
ghcr.io/ddybdahl/stream-of-time-public:latest
```

*(Also tagged as `ghcr.io/ddybdahl/stream-of-time-public:main`.)*

In **Unraid → Docker → Add Container**:
1. **Name**: `stream-of-time`
2. **Repository**: `ghcr.io/ddybdahl/stream-of-time-public:latest` *(or `:main`)*
3. **Network Type**: `bridge` (or your custom Docker network shared with `cloudflared` / reverse proxy)
4. **Add Path (for SQLite database persistence)**:
   - **Container Path**: `/app/data`
   - **Host Path**: `/mnt/user/appdata/stream-of-time` *(the container entrypoint fixes permissions automatically on startup)*
5. **Add Port**:
   - **Container Port**: `8080`
   - **Host Port**: `8085` *(or any free port on Unraid)*
6. **Add Variable (`INVITE_CODE`)**:
   - **Key**: `INVITE_CODE`
   - **Value**: pick a secret code to text friends & family (e.g. `berean-family-2026`). Leaving it blank lets users submit sign-up requests (which still wait in the admin approval queue by default when `REQUIRE_APPROVAL=true`).
7. *(Optional)* **Add Variables (`PUID` / `PGID`)**:
   - Unraid's `nobody:users` convention is `PUID=99` and `PGID=100` (defaults to `1000:1000` if omitted).
8. *(Optional)* **Add Variable (`TRUST_CF_ACCESS`)**:
   - **Key**: `TRUST_CF_ACCESS`
   - **Value**: `true` **only** if every request passes exclusively through Cloudflare Access Zero Trust (see §2 below). Leave `false` otherwise.

### Option C — Build Locally via Docker Compose Manager

If you have Unraid's **Docker Compose Manager** plugin installed:

```bash
git clone https://github.com/DDYBDAHL/Stream-of-Time-Public.git /mnt/user/appdata/stream-of-time-src
cd /mnt/user/appdata/stream-of-time-src
INVITE_CODE=berean-family-2026 docker compose up -d --build
```

---

## 2. Expose with Cloudflare Tunnel or Cloudflare Proxy

iOS requires **HTTPS** to install a PWA to the Home Screen and keep cookies/Service Workers active.

### Using Cloudflare Tunnel (`cloudflared`) — recommended (no router port-forwarding)
1. In the **Cloudflare Zero Trust dashboard → Networks → Tunnels**, add a **Public Hostname** (e.g. `bible.yourdomain.com`) pointing to:
   - Service Type: `HTTP`
   - URL: `http://<unraid-ip>:8085` (or `http://stream-of-time:8080` if on the same Docker network)
2. Ensure **SSL/TLS mode** in Cloudflare is **Full** or **Flexible** appropriately (Tunnel handles HTTPS termination at Cloudflare's edge automatically).
3. **Important if Cloudflare Caching is enabled**: Because the app serves `/api/*` endpoints with session cookies, ensure `/api/*` is never cached (Stream of Time sends `Cache-Control: no-store` on all `/api/*` routes, and you can also add a Cloudflare Cache Rule: URI Path starts with `/api/` → **Bypass cache**).

### Optional: Cloudflare Access Zero Trust Login
If you already put a Cloudflare Access policy in front of `bible.yourdomain.com` (for example, allowing only specific family email addresses via one-time email PIN):
- Set `TRUST_CF_ACCESS=true` in the container environment.
- Ensure Unraid port `8085` is **not** exposed directly to the public internet (only reachable via `cloudflared` or your trusted proxy), because `TRUST_CF_ACCESS=true` trusts the `Cf-Access-Authenticated-User-Email` header.
- Friends & family automatically get isolated study accounts tied to their Cloudflare Access email with no second password to remember.

### Hardening for Public Internet Exposure (Without Cloudflare Zero Trust)
If you open your site publicly without Cloudflare Zero Trust Access in front:
- Set **`TRUST_CF_ACCESS=false`** (never leave `true` when requests are not gated by Cloudflare Access).
- Set **`INVITE_CODE`** to a strong secret (or set `ALLOW_REGISTRATION=false` after your accounts are created) and keep `REQUIRE_LOGIN=true`, `REQUIRE_APPROVAL=true`, and `AI_REQUIRE_AUTH=true`.
- **Proxy headers for rate limiting:** Set `TRUST_CF_HEADERS=true` **only** if traffic always enters through Cloudflare Tunnel / Cloudflare Proxy (`CF-Connecting-IP`), or set `TRUST_PROXY=true` **only** if behind a trusted reverse proxy (Caddy, Nginx, Traefik) that sets `X-Forwarded-For` / `X-Forwarded-Proto` (with `TRUST_PROXY_HOPS` defaulting to `1`). Leave both `false` if exposed directly so clients cannot spoof IP headers.
- Set **`FORCE_SECURE_COOKIES=true`** when serving exclusively over HTTPS so session cookies always include the `Secure` attribute.
- Set **`ALLOW_NATIVE_CLIENTS=false`** if you only use the web UI/PWA and want to disable Bearer-token responses and localhost Capacitor CORS origins. Leave `true` (default) if you connect the Android APK.
- **Session & password hygiene:** Admin sessions expire after **7 days** (or **24 hours idle**); member sessions expire after **30 days** (or **14 days idle**). Common/weak passwords and passwords matching the username/display name/email are rejected. Users can change their password (which rotates their session and revokes all prior sessions) or sign out other devices from **Study Account → Account Security** (or **You → Account security & password** on mobile).
- **Security audit logs:** Failed logins, rate-limit lockouts, CSRF blocks, invalid invite codes, failed password changes, and unauthorized admin attempts are logged as single-line `[security] { ... }` JSON entries to container stdout (suitable for Fail2Ban / CrowdSec) and recorded (throttled) under **Admin Console → Activity → Security**.
- Optionally set **`AI_ALLOWED_HOSTS`** (comma-separated hostnames or `host:port`, e.g. `192.168.1.50:11434,192.168.1.50:8080`) to restrict where Admin Console AI/SearXNG tests and queries can connect.
- **Migrating existing Cloudflare Access users:** Any account originally provisioned via Cloudflare Access (`auth_provider = cloudflare`) has no password. Reset a password for each one in **Admin Console → Users** or via `docker exec -i stream-of-time node scripts/users.mjs reset <username>` (with `NEW_PASSWORD` or stdin) before turning off Zero Trust, and create your first admin account before exposing the container publicly.
- **Scripture files require sign-in:** Bible and Quran JSON datasets live outside `public/` in `scripture/` and are served via `/api/scripture/...` (requiring authentication whenever `REQUIRE_LOGIN=true`).

---

## 3. Sharing with Friends & Family (iOS & Android)

### On iPhone & iPad (iOS / iPadOS)
1. Open `https://bible.yourdomain.com` in **Safari** (important: use Safari, not an in-app browser like Messages or WhatsApp).
2. Tap the **Share** icon (square with upward arrow) at the bottom/top of Safari.
3. Scroll down and tap **Add to Home Screen** → **Add**.
4. Open **Stream of Time** from the Home Screen icon — it launches full-screen without Safari's address bar.
5. Sign in on the launch screen, or choose **Create account** to submit an access request (enter `INVITE_CODE` if configured). Once approved by the admin, all highlights, bookmarks, margin notes, and reading place sync across iPhone, iPad, and desktop — and survive browser resets.

### On Android
- Either install as a PWA in Chrome (**⋮ → Add to Home screen / Install app**), OR use the native Android APK and set your self-hosted Unraid server URL directly from the login gate (or under **You → Connect self-hosted Unraid server**).

---

## 4. Managing Accounts, Approvals & Resetting Passwords on Unraid

All accounts and synced study data live in a single SQLite file at `/mnt/user/appdata/stream-of-time/stream-of-time.db` (included automatically by Unraid's Appdata Backup plugin).

By default (`REQUIRE_LOGIN=true`, `REQUIRE_APPROVAL=true`, `ALLOW_REGISTRATION=true`):
- Visitors must **sign in** before accessing the Bible reader, chronological stream, or AI study tools.
- The **first registered account** (or first user provisioned via Cloudflare Access) is automatically approved as `admin`.
- Subsequent sign-ups are held in a **Pending Approval** queue until an admin clicks **Approve** or **Deny** in **Admin Console → Users** (admins can also toggle login gating, approval requirements, or public registration live under **App Access & Sign-up Policy**).

Admins can open the in-app **Admin Console** (under **Admin** in the desktop top bar, or **You → Admin Console** on mobile/Android) to approve/deny requests, manage users, reset passwords, view activity logs, and configure AI/search endpoints live.

You can also manage accounts from the Unraid terminal:

```bash
# List all registered users and their approval status
docker exec -it stream-of-time node scripts/users.mjs list

# Approve or deny a pending user
docker exec -it stream-of-time node scripts/users.mjs approve <username>
docker exec -it stream-of-time node scripts/users.mjs deny <username>

# Reset a user's password (also signs out old sessions)
docker exec -it stream-of-time node scripts/users.mjs reset <username> <new-password>

# Promote or demote a user role
docker exec -it stream-of-time node scripts/users.mjs role <username> admin

# Delete a user and their synced data
docker exec -it stream-of-time node scripts/users.mjs delete <username>
```

---

## 5. Optional: AI Study Assistant (Ollama / LiteLLM), Access Policy & SearXNG

By default, **Ask** runs 100% offline using the deterministic Ussher chart engine. If you self-host **Ollama**, **LiteLLM**, an OpenAI-compatible API, and/or **SearXNG**, you can connect them via **Admin Console → AI & Search** inside the web UI (saved in SQLite) or via Unraid container environment variables (used whenever no Web UI override is saved):

| Variable | Example | Purpose |
| --- | --- | --- |
| `REQUIRE_LOGIN` | `true` | Require sign-in before rendering the app (`true`/`false`, default `true`) |
| `REQUIRE_APPROVAL` | `true` | Hold new sign-ups after the first admin as pending until approved (`true`/`false`, default `true`) |
| `ALLOW_REGISTRATION` | `true` | Allow new users to sign up / request access after the first admin (`true`/`false`, default `true`) |
| `AI_PROVIDER` | `ollama` or `openai` | `ollama` uses native `/api/chat`; `openai` uses `/v1/chat/completions` (LiteLLM/OpenAI) |
| `AI_BASE_URL` | `http://192.168.1.50:11434` | Base URL of Ollama or LiteLLM (leave blank to keep AI disabled) |
| `AI_MODEL` | `qwen3.5:9b` | Model name or LiteLLM model alias |
| `AI_API_KEY` | *(optional)* | Virtual key / Bearer token (kept server-side only) |
| `AI_THINKING` | `off` | `off`, `default`, or `on` (`off` disables hidden thinking tokens for fast Q&A) |
| `AI_MAX_TOKENS` | `1024` | Max reply tokens for AI answers (`128`–`8192`, configurable live in Admin Console) |
| `AI_SECONDARY_PROVIDER` / `_BASE_URL` / `_MODEL` / `_API_KEY` | `openai` / `http://192.168.1.50:4000` / `gpt-5.5` | Optional second endpoint for testing/switching |
| `AI_ALLOW_ENDPOINT_SWITCH` | `false` | Allow non-admin members to switch endpoints (`true`/`false`) |
| `AI_SEARXNG_URL` | `http://192.168.1.50:8080` | Optional SearXNG URL for the opt-in **Web search** toggle |
| `AI_REQUIRE_AUTH` | `true` | Require signed-in accounts before calling `/api/ask` |

- **SearXNG note:** Ensure `json` is enabled under `search.formats` in your SearXNG `settings.yml` (e.g. `formats: [html, json]`).
- **Publishing templates:** Leave all `AI_*` variables blank in your Unraid template so other self-hosters start cleanly offline and can opt in with their own endpoints.

---

## 6. Adding Custom Bible & Quran Translations (JSON)

Stream of Time only ships public-domain and openly licensed scripture texts, but you can add your own licensed or personal JSON translations (for example, `esv.json`, `nlt.json`, `clear.json`, or `sahih.json`) in three ways:

### Option 1 — Upload in Admin Console → Scripture (Server-Wide)
1. Open **Admin Console → Scripture**.
2. Choose a `.json` file (up to 20 MB). The app validates the file and auto-converts supported formats before uploading.
3. Confirm the **Translation ID**, **Display label** (and **Short label** for Quran), and optional note/attribution, then click **Upload to Server**.
4. Uploaded files are saved under `/app/data/scripture/{bibles,quran}/` and immediately appear for all signed-in users.

### Option 2 — Unraid Drop-In Folder (Server-Wide, No Rebuild)
Drop `.json` files directly into your persistent appdata folders (created automatically on container startup):

```text
/mnt/user/appdata/stream-of-time/scripture/bibles/   # e.g. esv.json, nlt.json
/mnt/user/appdata/stream-of-time/scripture/quran/    # e.g. clear.json, sahih.json
```

Click **Rescan Folder** in **Admin Console → Scripture** (or reload the app) to pick them up.
- Filename matching is case-insensitive (`ESV.json` and `esv.json` both map to ID `ESV`).
- Built-in filenames (`bsb.json`, `web.json`, `asv.json`, `kjv.json`, `itani.json`, `pickthall.json`, `arabic.json`) are skipped automatically, so copying an existing mixed `scripture/` folder creates no duplicates.
- Set `CUSTOM_SCRIPTURE_DIR` only if you want to store custom JSON files outside `/app/data/scripture`.

### Option 3 — Personal Device Import (Private, Offline)
Any user can import their own JSON translations privately into their browser or device (IndexedDB) via **`+ Add / manage JSON…`** in the translation picker (or **You → Settings → Import / manage custom JSON translations** on mobile/Android). Device-local files are never uploaded to the server and work offline.

### Supported JSON Formats
- **Canonical Bible:** `{ "id": "ESV", "books": [[["In the beginning..."]]] }` (66 books, 1,189 chapters; `null` allowed for omitted verses).
- **Canonical Quran:** `{ "id": "SAHIH", "surahs": [["In the name..."]] }` (114 surahs, 6,236 ayahs).
- **Auto-converted formats:** 66-book object arrays (`[{ chapters: [...] }]`), book-name maps (`{ "Genesis": { "1": { "1": "..." } } }`), 114-surah object arrays, numbered surah maps (`{ "1": { "1": "..." } }`), and flat verse/ayah lists.

> Operators and users are responsible for ensuring they have the legal right to use any copyrighted translation files they upload or import. Do not commit copyrighted scripture texts to public repositories.

---

## 7. Troubleshooting

- **Missing Sign in / Create account options:**
  1. Check `http://<unraid-ip>:8085/api/health` in your browser or terminal — it must return `{"ok":true,"db":"sqlite",...}`. If it returns an error, check the container logs in Unraid (**Docker → stream-of-time → Logs**) and verify `/mnt/user/appdata/stream-of-time` is writable.
  2. Confirm you are running the latest image: in Unraid → **Docker**, click **Force Update** on `stream-of-time` (using `ghcr.io/ddybdahl/stream-of-time-public:latest` or `:main`), or if using Docker Compose Manager run `git pull && docker compose up -d --build`.
  3. Hard-refresh the web app (`Ctrl+Shift+R` / `Cmd+Shift+R`, or clear site data on iOS Safari) so the browser reloads the updated frontend bundle.


