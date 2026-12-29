# Weave (`weave-app`)

A simple, mobile-first bilingual (**English & Telugu**) Progressive Web App (PWA) that replaces the paper notebook of a power loom (saree weaving) unit in Andhra Pradesh, India.

Built with a **"simple first"** philosophy for non-technical and older users: `>= 48px` touch targets, icons + labels, quick-tap buttons, high-contrast light mode default (optional dark mode), minimal typing, IST (`Asia/Kolkata`) timestamps, and Indian Rupee (`₹1,20,000`) formatting.

---

## Scope (Version 1)

**Included**
- Single unit with a **dynamic loom list** (seeded with 8 looms; `8` is never hard-coded in logic).
- One shared unit login (Supabase Auth email/password) + **"Who is entering?"** (`Owner` / `Helper`) picker recorded on every entry.
- Mobile-first installable PWA (manifest, 192/512/maskable PNG icons, Workbox service worker, IndexedDB offline sync queue).
- Complete English & Telugu (`Noto Sans Telugu`) UI using central i18n string files.
- Soft-delete everywhere so deleted records remain visible in `activity_log`.
- Full CSV export (UTF-8 BOM for Telugu support in Excel / Google Sheets).
- Web Speech API **Listen** button on the Home Owed card (EN / TE).
- ~2s skippable opening weave animation respecting `prefers-reduced-motion`.

**Explicitly Out of Scope for v1**
- Middleman app, multi-owner/multi-unit UI, separate user logins/roles, WhatsApp integration, full stock counting, per-saree cost reports, in-app payments, Cash/UPI split field.

---

## Business Rules (Pure Functions in `src/lib/rules.ts`)

- **R-1 Amount owed**: `sum(sarees_given * rate) - sum(received) - sum(deductions)` (ignores soft-deleted entries).
- **R-2 Sarees with you**: `total_sarees_made - total_sarees_given`.
- **R-3 Body colour rotation**: Free-text colours (no fixed palettes or colour pickers), rotating every 5 sarees across 1–6 colours (repeats past 60). Blouse/pallu is constant per warp.
- **R-4 Warp colour index**: `n = sarees_already_woven + sum(daily_counts from warp start_date)`; `index = floor(n / 5) mod k`, displayed as `(index + 1) of k`, next change in `(5 - (n mod 5))` sarees.
- **R-5 Warp progress (60–62)**:
  - `n < 60`: `"Warp n/60"` and `"Sarees left: (60-n) to (62-n)"`
  - `60 <= n < 62`: drops `"/60"`, shows `"left: 0 to (62-n)"`, shows **Finish warp** button
  - `n >= 62`: shows `"Warp finished"` + **Start new warp**
  - Early finish lives under **Edit warp**; all finish/delete actions require `"Are you sure?"` confirmation.
- **R-6 Weekly wage (Mon–Sun)**: `earned = sarees * rate`; `to_pay = earned - advance_cut`; `pending_advance = advance_given - cumulative_advance_cut`. Warns if `advance_cut > pending_advance`. Covering weavers are credited via `daily_counts.weaver_id`.
- **R-7 Costs**: `weaver_wages_earned + yarn + electricity + repairs + other`.
- **R-8 Monthly profit**: Each Mon–Sun wage week belongs to the month in which Sunday (`week_end`) falls.
  - **Given view** = value of sarees given in month − costs
  - **Received view** = money received in month − costs

---

## Tech Stack & Design Choices

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | Fast local dev, strict typing for business rules |
| Styling | Tailwind CSS v4 + [tokens.ts](file:///d:/WaveFlowGravity/src/theme/tokens.ts) | Single central token file, easy high-contrast light/dark themes |
| PWA | `vite-plugin-pwa` (Workbox `generateSW`) | Zero-boilerplate manifest, precaching & auto-update SW |
| Offline Queue | `idb` (IndexedDB) + `localStorage` fallback | Durable offline queue in browsers; safe in `jsdom` tests |
| Backend | Supabase (Postgres + Auth + RLS) | Env-var-only anon/publishable key; unit isolation via RLS |
| Icons | Node PNG generator ([generate-icons.mjs](file:///d:/WaveFlowGravity/scripts/generate-icons.mjs)) | Zero extra image dependencies for 192/512/maskable PNGs |
| Testing | Vitest + Testing Library + Playwright + SQL RLS test | Fast pure-rule tests, mobile Chrome E2E, Postgres RLS proof |

---

## Setup & Supabase Configuration

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy environment template (never commit `.env` or secret/`service_role` keys):
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable/anon key only)

   > Without Supabase keys configured, the login screen offers **Continue in Offline Demo Mode** backed by `localStorage` + offline queue so you can evaluate or test all flows immediately.

3. Apply database schema & RLS policies:
   - Run [0001_initial_schema.sql](file:///d:/WaveFlowGravity/supabase/migrations/0001_initial_schema.sql) in the Supabase SQL Editor (creates all 10 tables with RLS enabled: `units`, `looms`, `weavers`, `daily_counts`, `warps`, `owed_entries`, `wage_weeks`, `expenses`, `to_buy`, `activity_log`).
4. Seed demo data (8 looms + sample entries):
   - Create a user in Supabase Auth (email/password).
   - Update `v_auth_user_id` inside [seed.sql](file:///d:/WaveFlowGravity/supabase/seed.sql) and run it in the SQL Editor.

---

## Commands

```powershell
npm run dev        # Start Vite dev server
npm run build      # Type-check (tsc -b) and build production PWA bundle
npm run preview    # Preview built dist/ locally
npm test           # Run Vitest unit + component + RLS schema tests
npm run test:e2e   # Run Playwright E2E tests (mobile Chrome Pixel 7)
```

### Installing Playwright Chromium (first time only)
```powershell
npx playwright install chromium
```

### Running Live Postgres RLS Isolation Tests
Against a Supabase/Postgres database with `0001_initial_schema.sql` applied:
```powershell
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_isolation.test.sql
```
The script runs inside `BEGIN; ... ROLLBACK;` so it leaves zero test data behind.

---

## Play Store Prep

- PWA & adaptive icon assets live in `public/icons/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon.svg`).
- English & Telugu Google Play listing copy (80-char short descriptions, full descriptions, and 6-screenshot plan) is in [docs/play-listing.md](file:///d:/WaveFlowGravity/docs/play-listing.md).

## Architectural Decisions Recorded
- **Demo Mode fallback**: Automatically shown on the login screen only when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are placeholders or absent, so local testing and E2E work without exposing credentials.
- **Activity Log append-only RLS**: `activity_log` only exposes `SELECT` and `INSERT` policies so audit history cannot be altered or purged.
- **UTC calendar math for Mon–Sun weeks**: `getWeekBoundsMonSun` uses UTC date arithmetic to prevent local browser timezone offsets from shifting Sunday/Monday boundaries.
- **UTF-8 BOM CSV export**: Prepends `\uFEFF` so Telugu script opens cleanly in Microsoft Excel and Google Sheets.
- **CSV formula prefix neutralization**: Prefixes text cells starting with `=`, `@`, `\t`, or `\r` with `'` while leaving signed numeric values untouched.
