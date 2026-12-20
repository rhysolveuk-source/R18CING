# R18CING HQ

Private motorsport operations dashboard for iRacing / Le Mans Ultimate. Built around an existing Google Sheets workbook and hosted as a Cloudflare Worker with static assets. No logger changes required.

## 1 — Connect Google Sheets

1. Open [script.google.com](https://script.google.com/) and choose **New project**. Create a **standalone** project (do not edit the existing race receiver).
2. Name it **R18CING HQ API**. Replace the default Code.gs with [apps-script/Code.gs](apps-script/Code.gs). Save.
3. In **Project settings → Script properties → Add script property**, set:
   * **SPREADSHEET_ID** — the characters between `/d/` and `/edit` of your Sim Racing sheet URL.
   * **HQ_API_TOKEN** — a NEW random secret at least 32 characters long. Generate and keep it in your password manager; do not reuse the race logger token.
4. **Deploy → New deployment → Web app**. Execute as **Me**; who has access **Anyone**. Authorize your account. The script needs spreadsheet access as you. The URL is public but all data POSTs require the private token; GET returns no data. Do not share the token or publish it in GitHub.
5. Copy the deployed **/exec** URL. Do not use the /dev URL.

If your Workspace policy doesn't allow Anyone, stop and use an authorized service account or another approved Google integration instead. Do not make the spreadsheet public.

## 2 — Deploy on Cloudflare

1. In [Cloudflare Workers & Pages](https://dash.cloudflare.com/), choose **Create application → Import a repository** (Workers Builds), authorize GitHub and select this repository.
2. Worker name: **r18cing-hq** (must match wrangler.toml). Production branch: **main**. Root directory: repository root.
3. Build command: `npm test` (optional). Deploy command: `npx wrangler deploy`. Cloudflare installs the package dependencies automatically. No frontend build or framework required.
4. Create/deploy. Initially the Worker intentionally returns 503 until a password is set.
5. In the Worker **Settings → Variables and Secrets**, add these as **Secret** type, not build variables:

| Name | Value |
|---|---|
| HQ_PASSWORD | A separate random password, at least 24 characters, using ASCII characters |
| SHEETS_WEBAPP_URL | Apps Script /exec deployment URL |
| SHEETS_API_TOKEN | Same new token as HQ_API_TOKEN |
| HQ_USER | Optional: your preferred login username (default: rhys) |

Deploy the new configuration. Visit the Worker URL, enter your username/password in the browser prompt. Select Refresh. You should see **SHEETS SYNC** and your real races. Do not store the secrets in the repository, source code, or screenshots. Add a Cloudflare Access policy for a second layer of authentication if desired.

## 3 — Check it

- Pit Wall: latest observed Sports Car iRating and licence, latest weekly totals, next recurring focus race.
- Race Planner: choose week and search series; manual Garage 61 targets and pace deltas.
- Session History: filter by simulator, session type and track; view debrief and download CSV.
- Driver Development: latest/previous weekly comparison and focus benchmarks.
- Race Debrief: logged race analysis plus on-demand lap chart.
- Content Studio, Clip Library: edit individual allowed fields with explicit confirmation. The script checks row identity and previous displayed value before writing. It refuses formula cells and preserves other fields; test one non-critical cell first.
- Partners: brand register.
- Settings: connection details and table record counts.

If Sheets isn't connected, the app displays an offline state. **Try sample data** uses entirely fictional records; `/?demo=1` also opens that view after authentication. Demo edits are temporary and never sent to Google.

## Notes / limits

- This is v0.1, not a real-time telemetry dashboard. Refresh requests pull current Sheets data; the PC does not need to be online to see previously synced data.
- Reads are capped at 1,200 most recent sessions, 500 clips, 250 focus rows and other reasonable per-tab caps. Lap lookups are capped at 1,000 matching laps. No logger files, local video paths or spreadsheet ID are committed.
- Pace is compared to the manual Garage 61 time from Focus Benchmarks, with no correction for weather, track state, car setup, fuel or fixed/open series. The app labels missing benchmarks as unassessed. Recurrence estimates are derived from the UK schedule strings, not an official live event service. The focus sheet contains dates without a year; verify the intended season/week (especially if you reuse it).
- The workbook supplies historical data for charts. Empty cells remain unknown rather than zero.
- Clip videos remain on the racing PC; the cloud dashboard only reads and edits metadata.
- Content and clip edits write only the allowlisted existing fields; the application does not add or delete rows.
- No social platform credentials or third-party publishing APIs are included.
- For local UI preview: run `python -m http.server 8765 --directory public` and open `http://localhost:8765/?demo=1`. This preview is separate from the deployed Worker; never run a public copy with real data embedded.
- Run `npm test` for model and Worker unit tests. Real Google Apps Script access and Cloudflare account deployment require one-time configuration in your accounts.

## Source layout

- `public/`: responsive web interface, logos and sample records
- `src/worker.mjs`: authenticated request and asset handler
- `apps-script/`: independent Google Sheet API
- `test/`: calculations and backend security tests

Keep the existing logger / receiver unchanged. Rotate any previously exposed logger credential separately as necessary.
