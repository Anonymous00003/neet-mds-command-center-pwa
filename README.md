# NEET MDS 2027 Unified Command Center (PWA — Google Docs Edition)

Lightweight, local-first mobile Progressive Web App designed for Android Chrome (**POCO M7**, weak 4G / intermittent connectivity) backed by your **existing** Google Sheets + **1 Google Doc per Topic** inside Google Drive.

- **Zero new database schemas** — writes only to raw input columns of your 3 active workbooks via Google Apps Script (`apps-script/Code.gs`).
- **Formula-safe** — `PYQ_INDEX` columns `M–R` and computed `Study Tracker v4` tabs (`DASHBOARD`, `PLANNER`, etc.) are strictly read-only.
- **No Markor auto-import** — re-upload notes cleanly in Tab 3; upserts update existing rows in place by `Topic + Page + Q_No` (preserving `Revision_Status` when not `"Not Started"`).
- **Termux stays untouched** — keep heavy batch PDF chunking in `run_mixed_bags.py` / `indexer.py`.

## Project Structure

- `index.html`, `manifest.json`, `sw.js` — Installable offline-first PWA shell
- `css/styles.css` — Dark-mode-first clinical slate UI (plus light mode toggle)
- `js/config.js` — Exact Sheet/Drive IDs, 18 Subject Codes, `PLANNER` settings, Skeleton Prompt builder
- `js/db.js` — IndexedDB cache (with `localStorage` fallback) + idempotent composite-key sync queue
- `js/seed.js` — Preview dataset mirroring your exact Sheet layouts (used in Dry-Run mode until live pull)
- `js/sync.js` — Dry-Run diff generator, batched Apps Script client, PDF/DOCX/offline HTML export helpers
- `js/tab-today.js` — **Tab 1:** Watch plan (`OLD 1–4`, `NEW 1–3`), R1–R5 revisions, mock countdown, quick log + `+4/-1` OMR calculator
- `js/tab-skeleton.js` — **Tab 2:** Strict `5Q-5A` reader, exact emoji badges, `🟡`/`🔴` + `Miss_Type`, inline `MB(...)`, `⚡ 1-Page Examiner Summary`, READY/PENDING PYQs
- `js/tab-sync.js` — **Tab 3:** 5–8 page note uploader, rule validator, End Summary `Add/Update/Replace` queue, `Sync Now`, Offline Doc pack export
- `apps-script/Code.gs` — Google Apps Script Web App backend

## 5-Minute Live Setup (One Time)

1. Open [script.google.com](https://script.google.com) → **New project**.
2. Paste the contents of [`apps-script/Code.gs`](apps-script/Code.gs) into `Code.gs` and save.
3. *(Recommended)* Open **Project Settings → Script Properties** and add:
   - `SYNC_TOKEN` — a secret passphrase you choose
   - `GEMINI_API_KEY` *(optional)* — only needed if you want one-tap image-to-Skeleton generation inside Tab 3 (otherwise use **Copy Exact Prompt** in Tab 3 with the Gemini app for free!)
4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone` (protected by `SYNC_TOKEN`)
5. Copy the `/exec` URL.
6. In the PWA, tap the **Settings (⚙)** icon → paste the `/exec` URL + `SYNC_TOKEN` → keep **Dry-Run Mode ON** first to inspect a diff preview → toggle **LIVE** when ready.

## Installing on Android Chrome (POCO M7)

Host this folder on any static HTTPS host (e.g., GitHub Pages, Netlify Drop, or Cloudflare Pages), open it once on Chrome over Wi-Fi/good 4G, tap **⋮ → Add to Home screen / Install app**, and the entire UI + today's cached study data works offline.
