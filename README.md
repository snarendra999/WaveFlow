# Weave (`weave-app` / వీవ్)

A simple, mobile-first bilingual (**English & Telugu**) Progressive Web App (PWA) replacing the paper notebook of power loom saree weaving units in Andhra Pradesh (built for the Mudireddypalli / Hindupur cluster).

- **Live App:** `https://weave-app-three.vercel.app`
- **Instant Live Demo (no login, browser-local sample data):** `https://weave-app-three.vercel.app/?demo=1`
- **Requirements & QA Matrix:** [docs/requirements-document.md](file:///d:/WaveFlowGravity/docs/requirements-document.md)
- **End-User Manual (EN + TE):** [docs/user-manual.md](file:///d:/WaveFlowGravity/docs/user-manual.md)
- **Play Store Copy:** [docs/play-listing.md](file:///d:/WaveFlowGravity/docs/play-listing.md)

---

## Architecture (v2.0 — Neon Postgres + Same-Origin Vercel `/api/*`)

| Layer | Choice |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS v4 |
| PWA & Offline | `vite-plugin-pwa` (Workbox `skipWaiting`, `clientsClaim`, `/api/` excluded) + IndexedDB sync queue scoped by `unit_id` |
| Backend API | Vercel Serverless Functions (`sin1`) under `/api/*` (`health`, `auth`, `data`, `sync`) |
| Database | Neon Postgres (`sin1`, **14 tables** in [db/schema.sql](file:///d:/WaveFlowGravity/db/schema.sql)) |
| Auth & Security | Salted `scrypt` passwords, HMAC-SHA256 `HttpOnly; Secure; SameSite=Lax` cookie, strict `unit_id` isolation, Helper-only invite-code sign-up |
| Charts & Export | Zero-dependency SVG charts (`DashboardsScreen.tsx`), UTF-8 BOM Telugu-safe CSV export |
| Testing | Vitest + Testing Library + Playwright Mobile Chrome (`Pixel 7` & `360×800`) |

> **Why Neon + Vercel `/api/*`?** Third-party `*.supabase.co` subdomains face DNS/TLS resets on several Indian ISPs. Same-origin `/api/*` backed by Neon (`sin1`) keeps access fast and reliable across mobile networks. Legacy Supabase migrations remain archived under `supabase/`.

---

## Key Capabilities

- **Multi-Organization Login:** Instant 1-step `Create Org`, Helper-only `Join Org` via 6-char invite code, `Sign In` (Org Code + Username OR Gmail), one-time legacy claim flow, Owner invite-code copy/rotate.
- **Core Notebook:** Dynamic Looms, Daily Count (`0–5` / `6+`, covering weaver), Warps (1–6 free-text body colours rotating every 5 sarees, `60–62` progress), Buyer Balance (`Sarees Given`, `Cash Received` w/ `PaidForSarees (optional)` + `Fill`, `Return / Cut`, Passbook), Weavers & History (re-hire check + unpaid advance alert), Weekly Weaver Wages (Mon–Sun), Expenses (`Yarn`, `Electricity`, `Repairs`, `Wages`, `Other`), To Buy (`Mark Bought`), Monthly Profit (Given/Received + Sunday month rule).
- **Grand Dashboards & Bank Loans:** 6 interactive tabs (`Overview`, `Earnings`, `Expenses`, `Wages`, `Bank Loans`, `Looms`), 4 period filters, Smart Unit Insights, 14-day heatmap, warp rings, loan EMI tracking with auto-suggested Principal/Interest split and overdue badges.
- **Audit & Backup:** Soft-delete everywhere, append-only `activity_log` with server-enforced `username (Owner/Helper)` attribution, full 14-column UTF-8 BOM CSV export.

---

## Local Setup & Commands

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Configure environment variables in `.env.local` (never commit secrets):
   - `DATABASE_URL` (Neon Postgres connection string)
   - `SESSION_SECRET` (random secret, `>= 16` chars)
   *(Or run Demo Mode locally with `VITE_DEMO_MODE=true`.)*
3. Apply database schema ([db/schema.sql](file:///d:/WaveFlowGravity/db/schema.sql)) to Neon Postgres.

```powershell
npm run dev        # Start Vite dev server
npm run build      # Type-check (tsc -b) and build production PWA bundle
npm test           # Run Vitest unit + component + schema/security tests
npm run test:e2e   # Run Playwright E2E tests (Demo Mode, Pixel 7 + 360x800)
```
