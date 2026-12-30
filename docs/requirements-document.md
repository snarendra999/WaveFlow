# Weave (`weave-app` / వీవ్) — Software Requirements Specification (SRS) & QA Traceability Matrix

> **Perspective:** Senior QA Engineer  
> **Rule of Accuracy:** Every requirement, formula, table, endpoint, validation rule, test reference, and defect in this document is verified directly against the live codebase (`commit 163615e`, Neon Postgres + same-origin Vercel `/api/*` backend) as of **2026-12-29**.

---

## 1. Document Control

| Field | Value |
|---|---|
| **Product Name** | Weave — Power Loom Notebook (`వీవ్ — మగ్గం ఖాతా పుస్తకం`) |
| **Package / Version** | `weave-app` `0.1.0` (Product Spec **v2.0** — Post-Neon Migration) |
| **Document Date** | 2026-12-29 |
| **Author Role** | Senior QA Engineer |
| **Repository Baseline** | `https://github.com/snarendra999/WaveFlow` (`main`, commit `163615e`) |
| **Live Production URL** | `https://weave-app-three.vercel.app` |
| **Instant Demo URL** | `https://weave-app-three.vercel.app/?demo=1` (local-only 6-month sample data; zero DB calls) |
| **Hosting & API Region** | Vercel (`sin1`, Singapore) — same-origin serverless functions under `/api/*` |
| **Active Database** | Neon Postgres (`weave-db`, region `sin1`, 14 tables) |
| **Legacy Backup Database** | Supabase (`eu-west-1`, untouched backup; subject to Indian ISP DNS resets on `*.supabase.co`) |
| **Primary Target Users** | Power loom saree weaving units in Andhra Pradesh (especially Mudireddypalli / Hindupur cluster), ~5–25 looms |
| **Release Status** | **Phase 0 Hardened (2026-12-30)** — `62/62` Vitest passing, `9/9` Playwright Demo E2E re-verified (`Pixel 7` & `360×800` EN/TE) |

### Revision History

| Version | Date | Summary |
|---|---|---|
| 1.0 | Prior (Supabase) | Initial single-unit v1 spec (10 tables, shared Supabase Auth login, R-1..R-8). |
| **2.0** | **2026-12-29** | Full rewrite reflecting live multi-org Neon Postgres + `/api/*` architecture (14 tables), Weaver History, 6 Grand Dashboards, Bank Loans & EMIs, Direct `Spend → Wages`, `?demo=1` instant demo, SW update hardening, Requirements-to-Test Traceability Matrix, and code-audited QA Defect Register. |

---

## 2. Purpose & Scope

### 2.1 Purpose
Weave replaces the paper notebook used by power loom saree weaving units with a simple, mobile-first, offline-capable, bilingual (**English & Telugu**) Progressive Web App (PWA). This document serves as the **single source of truth** for functional behavior, business math, API/data contracts, security boundaries, test coverage, and open QA risks.

### 2.2 In Scope (Current Live Build)
- **Multi-organization onboarding & auth**: Create Org (instant 1-step), Join Org via 6-character invite code, Sign In via `Org Code + Username + Password` OR `Email + Password`, one-time migrated account password claim (`SLV842` legacy flow), Owner invite-code copy & rotate.
- **Dynamic loom management**: Unlimited active looms (seeded with 8 in Demo Mode; no hard-coded limit of 8 in logic).
- **Daily saree production tracking**: `0–5` quick tap + `6+` numeric keypad, date picker, covering weaver reassignment, notes, soft-delete.
- **Warp tracking**: Free-text body colours (1–6 rotating every 5 sarees), fixed blouse/pallu colour, `sarees_already_woven` offset, `60–62` saree progress rules, finish / early finish / start new warp.
- **Buyer balance & passbook**: `Sarees Given`, `Cash Received` (with optional `PaidForSarees` count & `Fill` shortcut), `Return / Cut`, weighted-average saree-count summary, running-balance passbook.
- **Weavers directory & hiring history**: Active/Former status, search (name/phone/village), joined/left dates, notes, lifetime production/wage/advance stats, unpaid advance warning, mark left & re-hire.
- **Weekly weaver wages (`Mon–Sun`)**: Auto-prefill from daily counts (including covering days), advance cut tracking & over-cut warning, `Paid` / `Unpaid` toggle, monthly attribution by Sunday (`week_end`).
- **Expenses (`Spend`)**: 5 categories — `Yarn`, `Electricity`, `Repairs`, `Wages` (direct loom → weaver → `sarees × rate` calculator), `Other` — scoped to `All looms` or a single loom.
- **To Buy shopping list**: Add items (voice-friendly keyboard mic hint), `Mark Bought` directly creates a linked expense.
- **Monthly Profit**: `Given view` vs `Received view`, 5-category cost breakdown, Sunday-month rule.
- **6 Grand Executive Dashboards**: `Overview`, `Earnings`, `Expenses`, `Wages`, `Bank Loans`, `Looms`, with 4 period filters (`This Month`, `Last Month`, `6 Months`, `All Time`), zero-dependency SVG charts, 14-day production heatmap, warp progress rings, and Smart Unit Insights.
- **Bank Loans & EMIs**: Track `bank`, `mudra`, `cooperative`, and `private` loans; record monthly EMIs with auto-suggested Principal/Interest split; due/overdue/paid badges; repayment progress & EMI burden gauge.
- **Soft-delete & Append-only Activity Log**: Visible audit trail with `username (Owner/Helper)` attribution, old/new values, entity & actor filters, plus deleted-only view.
- **Full CSV Export**: Unified 14-column UTF-8 BOM CSV download (Telugu-safe in Excel/Sheets) including soft-deleted rows.
- **Offline-first PWA & Demo Mode**: IndexedDB sync queue (`localStorage` fallback), unit-scoped `localStorage` cache, Workbox auto-update service worker, `?demo=1` local sample preview, EN/TE toggle, Light/Dark mode, Web Speech `Listen` readout.

### 2.3 Explicitly Out of Scope (v2.0)
- Separate login/portal for Buyers (Middlemen) or Weavers.
- Multiple Buyers/Middlemen per organization (v2.0 maintains a single unified Buyer balance ledger per unit).
- Automated email/SMS OTP verification or unauthenticated Forgot-Password email reset on Neon.
- UI screen for changing password (`POST /api/auth?action=change-password` exists API-only; no UI yet).
- Admin member directory, role downgrade, or member removal endpoint.
- WhatsApp/SMS notifications, in-app UPI/bank payment processing, Cash vs UPI payment-method field.
- Raw-material yarn inventory/stock ledger or per-saree cost accounting sheets.
- Automated bank statement import / push notifications.
- Shed/Line grouping and multi-hundred-loom grid entry optimizations.

---

## 3. Stakeholders & Personas

| Persona | Auth / Access | Primary Jobs-to-be-Done |
|---|---|---|
| **Owner (`యజమాని`)** | Authenticated (`role = 'Owner'`) | Creates org, manages invite code, tracks buyer cash & balance, pays wages/expenses/EMIs, reviews dashboards & profit, audits Helper entries & deletions. |
| **Helper (`సహాయకుడు`)** | Authenticated (`role = 'Helper'`) | Records daily loom counts, covering weavers, warp progress, buyer deliveries, expenses, and To Buy items. *(Note: Current UI grants Helpers full CRUD access to all screens except viewing the Organization Invite Code — see `QA-001`.)* |
| **Evaluator / Demo Viewer** | Unauthenticated (`?demo=1` or Demo button) | Explores all screens & 6 dashboards locally using sample Mudireddypalli data without touching live DB records. |
| **Weaver (Data Subject)** | No app login | Tracked for daily output, weekly wages, advances, and re-hire history (private to the organization). |
| **Buyer / Middleman (External)** | No app login | External saree buyer tracked via `owed_entries` passbook. |

---

## 4. System Architecture & Environments

```mermaid
flowchart LR
    U["Mobile / Desktop Browser (PWA)"] --> SW["Workbox Service Worker\n(skipWaiting, /api/ excluded)"]
    U --> IDB["IndexedDB Queue\n(weave_offline_db)"]
    U --> LS["localStorage Cache\n(weave_db_v1_<unit_id>)"]
    U -->|"Same-origin HTTPS\nHttpOnly cookie"| API["Vercel Functions (sin1)"]
    API --> H["GET /api/health"]
    API --> A["GET/POST /api/auth?action=..."]
    API --> D["GET /api/data"]
    API --> S["POST /api/sync"]
    H --> DB["Neon Postgres (sin1)\n14 tables"]
    A --> DB
    D --> DB
    S --> DB
    DEMO["?demo=1 / VITE_DEMO_MODE=true"] -.->|"Local memory + localStorage only"| U
```

### Runtime Modes
1. **Production Live Mode** (`VITE_DEMO_MODE` unset): Connects to same-origin `/api/*` backed by Neon Postgres (`sin1`). Cookie-based session (`weave_session`, 30-day TTL).
2. **Instant Live Demo** (`https://weave-app-three.vercel.app/?demo=1` or `Skip Login — Open Live Demo` button): Sets `weave_demo_auth=true` and `weave_demo_sample_v1=true`, loads `buildGrandSamplePreview()` (6-month Mudireddypalli dataset), and skips all `/api/*` calls (`useApi = isBackendConfigured() && !isDemoMode && hasMember`).
3. **Isolated Test Demo Mode** (`VITE_DEMO_MODE=true`, used by Playwright E2E): `isBackendConfigured()` returns `false`; login screen shows Owner/Helper picker and `Continue in Offline Demo Mode`, loading `createSeedDatabase()` (8 looms, 4 weavers, 2 active warps, zero transactions).

---

## 5. Business Rules Specification

All core calculations are pure functions in [rules.ts](file:///d:/WaveFlowGravity/src/lib/rules.ts) and [analytics.ts](file:///d:/WaveFlowGravity/src/lib/analytics.ts). Every rule **ignores soft-deleted records** (`deleted_at != null`).

| Rule ID | Name | Formula / Behavior | Verified Example |
|---|---|---|---|
| **R-1** | **Amount Owed (`Buyer Balance`)** | $\text{Owed} = \sum(\text{given}) - \sum(\text{received}) - \sum(\text{deductions})$. For `given`, value = `sarees_count * rate_per_saree` when both are non-null, else `amount`. | `50 × ₹400 = ₹20,000`; `− ₹5,000` received = `₹15,000`; `− ₹1,000` cut = **`₹14,000`**. |
| **R-1a** | **Buyer Saree Equivalents** | `averageRate = totalGivenValue / totalGivenSarees`. `receivedSareesEquiv = explicitReceivedSarees + (uncountedReceivedValue / averageRate)`. `deductionSareesEquiv = totalDeductionValue / averageRate`. `pendingSareesEquiv = balanceAmount / averageRate`. Prefixed with `~` in UI when >1 distinct given rate exists (`hasMixedRates`). | Given `50 @ ₹400`, Received `₹4,000` (`10` sarees), Deduction `₹2,000` → Paid: `10`, Deducted: `5`, Pending: **`35 sarees`**. |
| **R-2** | **Sarees With You** | $\text{WithYou} = \sum(\text{daily\_counts.sarees\_count}) - \sum(\text{owed\_entries[type='given'].sarees\_count})$. Can be negative if deliveries are recorded before daily counts. | `60` made − `50` given = **`10`**. |
| **R-3** | **Body Colour Rotation** | Free-text array of `1..6` body colours (no fixed palette/hex picker). Changes every 5 sarees and wraps around past 60. `blouse_pallu_colour` stays constant per warp. | 6 colours: `0–4` → c1, `5–9` → c2, `10–14` → c3, etc. |
| **R-4** | **Warp Colour Index & Next Change** | `n = sarees_already_woven + sum(daily_counts for loom where count_date >= warp.start_date and (end_date is null or count_date <= warp.end_date))`. `index = floor(n / 5) mod k` (display `index + 1` of `k`). `nextChangeIn = 5 - (n mod 5)`. | `n = 12`, `k = 6` → `index = 2` → **Colour `3 of 6`**, next change in **`3` sarees**. |
| **R-5** | **Warp Progress (`60–62`)** | `n < 60`: shows `"Warp n/60"` and `"Sarees left: (60-n) to (62-n)"`.<br>`60 <= n < 62`: drops `"/60"`, shows `"left: 0 to (62-n)"`, shows **Finish warp** button.<br>`n >= 62`: shows `"Warp finished (n)"` + **Start new warp** button.<br>Starting a new warp automatically marks any previous active warp on that loom as `finished` (`end_date = new.start_date`). | `n = 58` + `2` today → `n = 60`, `"left: 0 to 2"`, Finish button appears. |
| **R-6** | **Weekly Weaver Wages (`Mon–Sun`)** | Week bounds calculated via pure UTC calendar math (`getWeekBoundsMonSun`) to avoid timezone drift. Sarees pre-filled from `daily_counts.weaver_id` (crediting covering weavers for the days they worked). `earned = sarees * rate`; `to_pay = earned - advance_cut`; `pending_advance = advance_given - cumulative_advance_cut`. Warning triggers if `advance_cut > max(0, pendingAdvanceBeforeCut)`. | `7 × ₹350 = ₹2,450`; cut `₹200` → To pay **`₹2,250`**; advance `₹1,500 → ₹1,300`. Cutting `₹2,000` triggers warning. |
| **R-7** | **Operating Costs** | $\text{Costs} = \text{wagesEarned} + \text{yarn} + \text{electricity} + \text{repairs} + \text{other}$. Direct `expenses` with `category = 'wages'` map into **`wagesEarned`** (and `wagesPaid` in analytics), **not** `other`. | Yarn `₹1,000` + Direct Wages `₹1,200` + Wage Week `₹2,450` → Costs **`₹4,650`** (`wagesEarned = ₹3,650`, `other = ₹0`). |
| **R-8** | **Monthly Profit & Sunday Rule** | Each Mon–Sun `wage_week` belongs to the calendar month of **`week_end` (Sunday)** (`YYYY-MM`).<br>**Given view** = `givenValue − totalCosts`<br>**Received view** = `receivedValue − totalCosts`<br>Bank Loan EMIs are **excluded** from Operating Profit. | Week `2026-12-28 → 2027-01-03` counts in **`2027-01`**, not `2026-12`. |
| **R-9** | **Bank Loans, EMIs & Net After EMIs** | `principalRepaid = sum(principal_part)`, `interestPaid = sum(interest_part)`, `remainingBalance = max(0, principal_amount - principalRepaid)`, `progressPct = min(100, round(principalRepaid / principal_amount * 1000) / 10)`. `paidThisMonth` checks active payments matching `for_month` (fallback `payment_date.slice(0,7)`). `isOverdueThisMonth = isActive && !paidThisMonth && currentDay > emi_due_day`. `emiShareOfIncomePct = round(loanEmiPaid / (givenValue || receivedValue) * 1000) / 10` (`<25%` Healthy, `25–40%` Watch, `>40%` High). `netAfterLoansGiven = operatingProfitGiven - loanEmiPaid`. Suggested split: `estInterest = min(amount, round(remaining * (ratePct/12/100)))`, `principalPart = amount - estInterest`. | `₹2,00,000` at `12% p.a.`, EMI `₹10,000` → suggested `₹2,000` interest + `₹8,000` principal. |
| **R-10** | **Direct `Spend → Wages` Caution** | `Spend → Wages` lets owners record ad-hoc payouts (`Loom → Weaver → Sarees × Rate`). System displays a caution note not to re-enter the same payout under `More → Weaver Wages`. No automatic deduplication exists. | `Loom 1`, `Raju`, `8 × ₹150 = ₹1,200`. |
| **R-11** | **Soft-Delete & Audit Trail** | Business deletions set `deleted_at` and `updated_at` (never SQL `DELETE` via API). Every create/update/delete/finish writes an append-only `activity_log` row containing `old_value`, `new_value`, `entered_by`, `entered_by_name`, and IST timestamp. | Deleted `₹4,000` Given entry drops balance to `₹0` and remains visible under `Activity Log → Deleted only`. |
| **R-12** | **IST & INR Formatting** | All default dates use `Asia/Kolkata` (`getTodayIST()`); timestamps use `+05:30` with millisecond precision (`YYYY-MM-DDTHH:mm:ss.mmm+05:30`). Currency uses `en-IN` lakh/crore grouping with zero decimals (`Math.round`), e.g., `₹1,20,000` or `-₹5,000`. | `120000` → `₹1,20,000`; `-4650` → `-₹4,650`. |

---

## 6. Functional Requirements & Acceptance Criteria

### FR-AUTH — Authentication, Multi-Organization & Invites (`Priority: Must`)
- **FR-AUTH-01 (Splash Screen):** Displays ~2s opening weave animation (`500ms` if `prefers-reduced-motion`), skippable via `Skip` button. Skipped automatically on `?demo=1`.
- **FR-AUTH-02 (Sign In):** Supports two modes via single form:
  - **Username login:** Requires `Organization Code` (auto-uppercased, remembered in `weave_last_org_code`), `username`, and `password`.
  - **Email login:** If identifier contains `@`, `Organization Code` is optional.
  - Validation errors: empty identifier/password → *"Please enter both username/email and password."*; username without org code → *"Please enter your Organization Code to sign in with username."*
- **FR-AUTH-03 (Create Organization — Instant 1-Step):** Inputs: `Organization Name` (min 2 chars), `Username` (`^[a-z0-9._-]{3,30}$`, auto-lowercased), `Password` (min 6 chars), optional `Gmail`. Creates `app_users`, `units` (with random 6-char unambiguous code excluding `I/O/0/1`, `default_language = 'te'`), and `unit_members` (`role = 'Owner'`). Sets `HttpOnly` cookie and signs in immediately.
- **FR-AUTH-04 (Join Organization — Instant 1-Step):** Inputs: `Organization Code` (min 4 chars client-side), `Account Role` (`Owner` / `Helper`, default `Helper`), `Username` (unique per org), `Password` (min 6 chars), optional `Gmail`. Rejects invalid code (`404`), duplicate username in org (`409`), or duplicate email (`409`). *(See Security Defect `QA-001`.)*
- **FR-AUTH-05 (One-Time Migrated Account Claim):** If `app_users.password_hash IS NULL AND is_migrated = true`, `POST /api/auth?action=signin` returns `403 { code: "MIGRATED_CLAIM_REQUIRED" }` and UI switches to `Set Your Password Once` tab, requiring matching `orgCode`, `username`, `email`, and new password (`>= 6` chars).
- **FR-AUTH-06 (Locked Identity & Invite Management):** Authenticated sessions lock header badge to `username (Owner/Helper)` (no toggle). Owners see **Organization Invite Code** inside `More` with `Copy` and `New Code` (rotates 6-char code via `POST /api/auth?action=rotate-invite`).
- **Given/When/Then AC:**
  - *Given* an unclaimed migrated user (`SLV842` / `narendra`), *when* they submit Sign In, *then* backend returns `403 MIGRATED_CLAIM_REQUIRED` and UI transitions to the Claim form pre-filling `username`.
  - *Given* a valid cached profile (`weave_member_cache_v2`), *when* the user reopens the app, *then* Home opens immediately while `/api/auth?action=session` validates in background (with `4.5s` failsafe if loading).

### FR-HOME — Home Dashboard (`Priority: Must`)
- Displays **Buyer Balance** card with `Listen` button (Web Speech API `en-IN` / `te-IN`; graceful notice if unsupported) and saree-count breakdown bar when `totalGivenSarees > 0`.
- Displays **Sarees with you** (`Made` • `Given`) and **Profit this month** (`Given view` / `Received view` toggle).
- Displays **Grand Dashboards & Bank Loans** gradient banner navigating to `Dashboards` (`overview`).
- Displays 4 Quick Actions (`Daily Count`, `Sarees Given`, `Cash Received`, `Add Expense`).
- Displays **Last 5 Activity Log entries** with `View all` link.

### FR-DAILY & FR-WARP — Daily Count & Warp Tracking (`Priority: Must`)
- Date picker defaults to IST today; shows sum of sarees across active looms for selected date.
- Empty state guides user to `More → Looms` when 0 active looms exist.
- Each active loom card displays: Loom name, saved count badge, tap-to-switch **Weaver** picker (saves immediately, defaults count to `0` if unsaved — enables covering weaver credit per R-6), `0–5` tap buttons, `6+` button (opens numeric input + optional notes + soft-delete button with `ConfirmModal`).
- Store maintains **1 active count per `(loom_id, count_date)`** (updates in place; logs `old_value → new_value`). *(See `QA-005` for DB uniqueness gap.)*
- **Warp block:** `Set up warp` when none; active warp shows stage (`R-5`), active body colour (`pos of k`), `Next change in X sarees`, fixed blouse/pallu colour, `Edit warp`, conditional `Finish warp` (`60–61`), conditional `Start new warp` (`>=62`). `WarpModal` requires blouse/pallu + 1..6 non-empty body colours; `Edit Warp` exposes `Finish warp early` with confirmation.

### FR-BUYER — Buyer Balance & Passbook (`Priority: Must`)
- Banner shows `Buyer Balance`, `Made so far`, `With you`, and saree summary (`Given`, `Paid`, optional `Deducted`, `Pending`).
- 3 entry modes: `Sarees Given` (`sarees_count > 0`, `rate > 0`, live preview, pre-fills rate from most recent given entry or `400`), `Cash Received` (`amount > 0`, optional `PaidForSarees` count, **`Fill`** button appears when `PaidForSarees > 0`, `amount` empty, and `averageRate > 0` to auto-fill `round(count * avgRate)`), `Return / Cut` (`amount > 0`).
- Validation rejects `<= 0` with *"Please enter a valid number greater than 0."*
- Passbook displays newest-first active entries with chronological running balance, `Paid for: X sarees` note when explicitly entered, actor attribution, and soft-delete with `ConfirmModal`.

### FR-WEAVER — Weavers & Recruitment History (`Priority: Must`)
- Header with search bar (matches `name`, `phone`, `village`), status filter (`All` / `Active` / `Former`), and `Add Weaver` button.
- Profile fields: `name` (required), `phone`, `village`, `joined_date`, `default_rate_per_saree` (default `350`), `advance_given` (default `0`), `notes`.
- Cards show Active/Former badge, sarees woven, avg/day, and amber warning if `pendingAdvance > 0` (stronger warning if Former).
- `View History` expands 6 KPI tiles (`Sarees woven`, `Days worked`, `Avg / day`, `Total earned`, `Total paid`, `Last worked`), `Weekly wage history`, and latest **15** daily counts.
- `Mark as Left` / `Re-hire` toggles `is_active` after `ConfirmModal` (preserving full history). *(See `QA-010` re: `joined_date` overwrite on re-hire.)*
- Footer states history is private to the organization.

### FR-WAGES — Weekly Weaver Wages (`Priority: Must`)
- Mon–Sun week selector with `Previous week` / `Next week` buttons (`±7` UTC days).
- Header displays `Total earned` and `Total to pay` across active weavers (saved rows use stored values; unsaved rows preview live calculations).
- Each active weaver card pre-fills `sarees` from `daily_counts.weaver_id` (`R-6`), `rate` from weaver's latest wage week `<= weekEnd` (or `default_rate_per_saree`), and `advance_cut = 0`.
- Shows warning alert when `advance_cut > max(0, pendingAdvanceBeforeCut)`.
- `Save week` upserts by `(weaver_id, week_start, week_end)`; `Paid` / `Unpaid` button saves immediately.
- `Manage Weavers` panel allows inline add, edit, and soft-delete (with confirmation).

### FR-EXPENSE — Expenses / Spend (`Priority: Must`)
- Month picker (`YYYY-MM`) + live `Month total` banner.
- 5 categories: `Yarn`, `Electricity`, `Repairs`, `Wages`, `Other`.
- Selecting **`Wages`** reveals Weaver dropdown, `Sarees`, `Rate / saree (₹)`, live `sarees × rate` auto-fill into `Amount (₹)` (still manually editable), auto-generated description fallback (`Wages — <Weaver> (<S> × ₹<R>)`), and double-counting caution note. Selecting a Loom auto-selects its default weaver when `category === 'wages'`. *(See defect `QA-007` when switching looms with an existing rate.)*
- Validation rejects `amount <= 0` (or `wageCalcTotal <= 0`).
- Newest-first list with category icon, loom label (`All looms` default), date, actor, notes, amount, and soft-delete with confirmation.

### FR-TOBUY — Shopping List (`Priority: Must`)
- Input field (`item_name` required) with keyboard microphone hint for Telugu/English dictation, optional notes.
- `Pending items` list with `Mark Bought` button opening modal (`amount > 0`, 4 categories excluding `wages`, date, loom, notes).
- `Save & add expense` marks item `is_bought = true`, links `expense_id`, creates matching `expenses` record, and writes 2 `activity_log` entries.
- `Bought` section displays struck-through items with delete option.

### FR-PROFIT — Monthly Profit (`Priority: Must`)
- Month picker (`YYYY-MM`), `Given view` / `Received view` toggle, signed hero card (`Profit +₹X`, `Loss -₹X`, or `Break-even ₹0`).
- Shows Revenue, 5-row Cost Breakdown (`Weaver wages earned`, `Yarn`, `Electricity`, `Repairs`, `Other`), `Total costs`, and Sunday-month rule note.

### FR-DASH — 6 Grand Executive Dashboards (`Priority: Should / Implemented`)
- 4 period filters: `This Month`, `Last Month`, `6 Months`, `All Time`.
- 6 scrollable tabs:
  1. **Overview:** 4 KPI cards (Earnings, Expenses, Bank EMIs Paid, Net After EMIs), interactive *Where Every Rupee Went* Donut, 6-month Income vs Outflow vs EMI Grouped Bar, 6 Smart Unit Insights.
  2. **Earnings:** 3 KPI cards, 6-month Earnings vs Cash Received Area Trend, Buyer Collection Progress Ring + saree counts.
  3. **Expenses:** 5 category KPI cards, Category Donut, 6-month Stacked Bar, Spending by Loom horizontal bars.
  4. **Wages:** 4 KPI cards (Wages Earned, Paid, Unpaid, Pending Advances), Paid vs Unpaid Grouped Bar, Weaver Leaderboard, Advance Recovery Ring (when `totalAdvGiven > 0`).
  5. **Bank Loans:** Portfolio hero (Borrowed, Principal Repaid, Interest Paid, Remaining), Repayment Ring, EMI Burden gauge, 6-month Principal vs Interest Stacked Bar, Loan Cards (see `FR-LOAN`).
  6. **Looms:** 4 KPI cards, Sarees Woven by Loom horizontal bars, 14-day Production Heatmap, Active Warp Progress Rings.
- Interactive charts show exact ₹ values on hover/tap.
- `Load 6-Month Sample Preview` and `Reset Demo` buttons appear **only** when `isDemoMode === true`.

### FR-LOAN — Bank Loans & EMIs (`Priority: Should / Implemented`)
- `Add Bank Loan` / `Edit Loan` modal: `lender_name` (required), `loan_type` (`bank` | `mudra` | `cooperative` | `private`), `principal_amount` (> 0), `monthly_emi` (> 0), `interest_rate_pct` (`>= 0`, default `9.5`), `emi_due_day` (`1..31`, default `5`), `tenure_months` (`>= 1`, default `36`), `start_date`, optional `loom_id`, `status` (`active` | `closed` on edit), `notes`.
- Each loan card displays badge (`Paid this month`, `Overdue`, or `Due this month`), progress bar, remaining balance, interest paid, latest **3** EMI payments with delete icon, `Pay EMI`, `Edit`, `Delete`.
- `Pay EMI` modal defaults to `monthly_emi` and auto-calculates Principal/Interest split via `suggestEmiSplit`, editable manually; changing `amount` re-suggests split. Soft-deletes require `ConfirmModal`. *(See defect `QA-004`.)*

### FR-LOOM — Loom Management (`Priority: Must`)
- Active loom count header, `Add Loom`, inline add/edit form (`name` required, `default_weaver_id` optional, `notes`), Active/None warp badge, soft-delete with `ConfirmModal`.

### FR-ACT — Activity Log (`Priority: Must`)
- Filter chips: `All`, `Owner`, `Helper`, `Deleted only`.
- Entity dropdown: `All items`, `Daily count`, `Balance entry`, `Warp`, `Weekly wage`, `Expense`, `To Buy`, `Bank Loan`, `EMI Payment`, `Loom`, `Weaver`.
- Displays action badge, `username (Owner/Helper)` badge, entity label, `(Soft-deleted)` tag for deletes, summary, `Old → New`, and IST timestamp.

### FR-CSV — Unified CSV Export (`Priority: Must`)
- Accessible from `More → Export CSV` and `Activity Log → Export CSV`.
- Downloads `weave-export-YYYY-MM-DD.csv` with UTF-8 BOM (`\uFEFF`) for Telugu rendering in Excel/Google Sheets.
- 14 columns: `table,id,date,type_or_category,loom_or_weaver,summary_or_name,count_or_rate,amount,extra,entered_by,notes,deleted_at,created_at,updated_at`.
- Exports **11 tables** (including soft-deleted rows). Neutralizes leading `=`, `@`, `\t`, `\r` with `'`, leaving signed numeric values (`-1200`) intact. *(See `QA-011` for omitted fields.)*

### FR-OFFLINE, FR-I18N, FR-DEMO, FR-PWA (`Priority: Must`)
- **Offline Queue:** `idb` (`weave_offline_db` / `sync_queue`) with `localStorage` fallback. Flush order (`TABLE_FLUSH_ORDER`): `weavers(1) → looms(2) → loans(3) → expenses(4) → warps(5) → daily_counts(6) → owed_entries(7) → wage_weeks(8) → to_buy(9) → loan_payments(10) → activity_log(11)`. Pending ops flush **before** `/api/data` hydration; hydration skips if any offline items remain so unsynced local edits are never overwritten.
- **i18n & Theme:** `weave_lang` (`en`/`te`, default `en` on first visit; note DB `units.default_language` defaults `'te'` though UI does not currently read it!), `weave_theme` (`light`/`dark`, default `light`), `Noto Sans Telugu` + `Plus Jakarta Sans`.
- **PWA:** Manifest `display: 'standalone'`, `orientation: 'portrait'`, `theme_color: '#1A1B4B'`, icons `192`, `512`, `maskable-512`. Workbox: `registerType: 'autoUpdate'`, `skipWaiting: true`, `clientsClaim: true`, `cleanupOutdatedCaches: true`, `navigateFallbackDenylist: [/^\/api\//]`.

---

## 7. Non-Functional Requirements

| Category | Requirement | Current Verified Status |
|---|---|---|
| **Accessibility & Usability** | Touch targets `>= 48px` (`.touch-target`), `aria-pressed`/`aria-current`/`role="alertdialog"`/`role="alert"`/`role="status"`, reduced-motion support, light high-contrast default. | Verified across all 12 nav destinations at `360×800` (EN light + TE dark) with zero horizontal overflow. *(Note: minor header buttons drop to `min-w-[40px]` on narrow phones; `min-height: 48px` still met.)* |
| **Performance** | Fast load on Indian 4G mobile networks; no third-party DB hosts blocked by ISPs. | Vercel + Neon pinned to `sin1`. Production JS bundle: **`540.44 kB` (`136.20 kB` gzipped)**. `/api/auth?action=session` measured `0.43s`. |
| **Security & Tenant Isolation** | Passwords salted with random 16-byte salt + `scrypt(64)` + `timingSafeEqual`. Session cookie signed with HMAC-SHA256 (`SESSION_SECRET >= 16 chars`), `HttpOnly`, `SameSite=Lax`, `Secure` in prod, 30-day TTL. Every `/api/data` & `/api/sync` query forces `unit_id = member.unit_id` and verifies FK ownership. No DB credentials in client bundle. | Implemented & live-smoke verified (`/api/data` & `/api/sync` return `401` unauthenticated). See `QA-001`, `QA-002`, `QA-006` for hardening items. |
| **Reliability & Backups** | Soft-delete on business tables, append-only `activity_log`, GitHub private repo backup, legacy Supabase backup preserved. | Active DB on Neon `sin1`; Git backup `163615e`. No automated scheduled pg_dump export configured yet. |
| **Compatibility** | Android Chrome (primary PWA target), Desktop Chrome/Edge; graceful fallback for `speechSynthesis` and clipboard APIs. | Tested on Playwright Pixel 7 & `360×800`. iOS Safari not yet tested. |
| **Scale Envelope** | Ideal today for **5–25 looms**. At **100+ looms**, requires: (1) paginated `/api/data` & server-side aggregation, (2) IndexedDB data cache replacing `localStorage` (~5 MB cap), (3) Shed/Line grouping & bulk entry grid, (4) multi-buyer support. | Documented honest limitation (`QA-012`). |

---

## 8. Data Model Summary (`db/schema.sql` — 14 Neon Postgres Tables)

| # | Table | PK | Key FKs & Constraints | Soft-Delete? |
|---|---|---|---|---|
| 1 | `app_users` | `id uuid` | Unique partial index on `lower(email)`; `password_hash` nullable for migrated users; `is_migrated` bool. | No |
| 2 | `units` | `id uuid` | `auth_user_id → app_users(id)`; unique partial index `upper(invite_code)`; `default_language IN ('en','te')`. | Yes |
| 3 | `unit_members` | `id uuid` | `unit_id → units`, `auth_user_id → app_users` (unique active), unique active `(unit_id, lower(username))`, `username ~ '^[a-z0-9._-]{3,30}$'`, `role IN ('Owner','Helper')`. | Yes |
| 4 | `weavers` | `id text` | `unit_id → units`; `default_rate_per_saree >= 0`, `advance_given >= 0`, `phone`, `village`, `joined_date`, `left_date`, `is_active`. | Yes |
| 5 | `looms` | `id text` | `unit_id → units`, `default_weaver_id → weavers (SET NULL)`, `sort_order`, `is_active`. | Yes |
| 6 | `daily_counts` | `id text` | `unit_id → units`, `loom_id → looms`, `weaver_id → weavers (SET NULL)`, `sarees_count >= 0`. *(No DB unique index on `(unit_id, loom_id, count_date)` — see `QA-005`.)* | Yes |
| 7 | `warps` | `id text` | `unit_id → units`, `loom_id → looms`, `sarees_already_woven >= 0`, `cardinality(body_colours) BETWEEN 1 AND 6`, `status IN ('active','finished')`. | Yes |
| 8 | `owed_entries` | `id text` | `unit_id → units`, `type IN ('given','received','deduction')`, nullable non-negative `sarees_count`/`rate_per_saree`, `amount >= 0`. | Yes |
| 9 | `wage_weeks` | `id text` | `unit_id → units`, `weaver_id → weavers`, `week_start`, `week_end`, `sarees_count`, `rate_per_saree`, `earned`, `advance_cut`, `to_pay` (signed), `is_paid`. | Yes |
| 10 | `expenses` | `id text` | `unit_id → units`, `loom_id → looms (SET NULL)`, `category IN ('yarn','electricity','repairs','other','wages')`, `amount >= 0`. | Yes |
| 11 | `to_buy` | `id text` | `unit_id → units`, `expense_id → expenses (SET NULL)`, `is_bought`. | Yes |
| 12 | `loans` | `id text` | `unit_id → units`, `loom_id → looms (SET NULL)`, `loan_type IN ('bank','mudra','cooperative','private')`, `emi_due_day BETWEEN 1 AND 31`, `tenure_months >= 1`, `status IN ('active','closed')`. | Yes |
| 13 | `loan_payments` | `id text` | `unit_id → units`, `loan_id → loans (CASCADE)`, `for_month ~ '^\d{4}-\d{2}$'`, `amount`, `principal_part`, `interest_part >= 0`. | Yes |
| 14 | `activity_log` | `id text` | `unit_id → units`, `action IN ('create','update','delete','finish')`, `entity` (10 allowed types), `summary`, `old_value`, `new_value`, `entered_by`, `entered_by_name`. | **Append-only** |

*All 11 business tables (`#4`–`#14`) include `entered_by IN ('Owner','Helper')` and `entered_by_name text`.*

---

## 9. API Contract Specification (`/api/*`)

All responses return `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

| Method & Endpoint | Auth | Request / Key Fields | Success Response | Key Error Codes |
|---|---|---|---|---|
| `GET /api/health` | Public | None | `200 { ok: true, db: "neon", region: "sin1" }` | `500` DB unavailable |
| `GET /api/auth?action=session` | Cookie (opt) | None | `200 { member: AuthMember \| null }` | `400` unknown action, `500` |
| `POST /api/auth?action=signin` | Public | `{ orgCode?, identifier, password }` | `200 { member }` + `Set-Cookie: weave_session` | `400` missing fields, `401` invalid creds, `403 MIGRATED_CLAIM_REQUIRED` |
| `POST /api/auth?action=claim-migrated` | Public | `{ orgCode, username, email, newPassword }` | `200 { member }` + `Set-Cookie` | `400` validation, `403` no unclaimed match, `409` already set |
| `POST /api/auth?action=create-org` | Public | `{ orgName, username, password, email? }` | `201 { member }` + `Set-Cookie` | `400` validation, `409` email exists, `500` code gen failure |
| `POST /api/auth?action=join-org` | Public | `{ inviteCode, username, password, role, email? }` | `201 { member }` + `Set-Cookie` | `400` validation, `404` invalid org code, `409` username/email taken |
| `POST /api/auth?action=change-password` | Required | `{ newPassword }` (`>=6` chars) | `200 { ok: true }` *(no UI wired yet)* | `400`, `401` |
| `POST /api/auth?action=rotate-invite` | Owner only | `{}` | `200 { invite_code }` | `401`, `403` non-Owner |
| `POST /api/auth?action=signout` | Public | `{}` | `200 { ok: true }` + clears cookie | — |
| `GET /api/data` | Required | None | `200` with all 11 unit-scoped arrays (`looms` ordered by `sort_order ASC`, `activity_log` by `created_at DESC`) | `401`, `500` |
| `POST /api/sync` | Required | `{ table, operation: 'upsert'\|'insert'\|'delete', record_id, payload }` | `200 { ok: true }` | `400` invalid table/missing ID, `401`, `403` cross-unit FK ref, `500` |

**`api/sync` Protection Rules:**
- Allow-lists table names and column names via `TABLE_COLUMNS`.
- Forces `unit_id = member.unit_id` on every insert/upsert/delete.
- Validates referenced FK IDs (`default_weaver_id`, `weaver_id`, `loom_id`, `expense_id`, `loan_id`) belong to `member.unit_id` (`403` otherwise).
- `activity_log` uses `INSERT ... ON CONFLICT (id) DO NOTHING` and ignores `operation: 'delete'`.
- Business table upserts include `WHERE public.${table}.unit_id = EXCLUDED.unit_id` preventing cross-org overwrite.

---

## 10. Approved UI Terminology Standard

| Concept | English (`en.ts`) | Telugu (`te.ts`) | Notes |
|---|---|---|---|
| Buyer Tab | `Buyer` | `వ్యాపారి` | Approved standard |
| Balance Heading (`Buyer` screen) | `Buyer Balance` | `ప్రస్తుత బాకీ` | Approved standard |
| Balance Heading (`Home` screen) | `Buyer Balance` | `మధ్యవర్తి బాకీ` ⚠️ | **Mismatch — see `QA-009`** |
| Buyer Entries | `Sarees Given` / `Cash Received` / `Return / Cut` | `ఇచ్చిన చీరలు` / `అందిన డబ్బు` / `తగ్గింపు / రిటర్న్` | Approved |
| Paid Count Field | `PaidForSarees (optional)` + `Fill` | `చెల్లించిన చీరలు (ఐచ్ఛికం)` + `నింపండి` | Single word `PaidForSarees` + `(optional)` |
| Daily Overflow Key | `6+` | `6+` | Approved |
| Direct Expense Wages | `Wages` | `కూలీలు` | 5th category under `Spend` |
| Actor Attribution | `Username (Owner/Helper)` | `Username (యజమాని/సహాయకుడు)` | Role-only fallback in Demo Mode |

---

## 11. Senior QA Test Strategy & Traceability Matrix

### Latest Executed Test Baselines
- **Vitest (`npm test`, verified 2026-12-29):** **6/6 files, 59/59 passed** (`rules.test.ts`: 30, `rlsSchema.test.ts`: 7, `analytics.test.ts`: 5, `offlineAndCsv.test.ts`: 4, `AuthContext.test.tsx`: 5, `App.test.tsx`: 8). *(1 non-failing React `act(...)` stderr warning in `App.test.tsx`.)*
- **TypeScript + Production Build (`tsc -b && vite build`):** Passed (`540.44 kB` / `136.20 kB` gzipped).
- **Playwright E2E (`e2e/weave.spec.ts`, Pixel 7 + `360×800`, Demo Mode only):** **9/9 passed** prior to the final `?demo=1` & SW config edits (not yet re-run post-edit, and **never yet executed automatically against live Neon `/api/*`**).
- **Live API Smoke Checks:** Verified `/api/health` (`200`), `/api/auth?action=session` (`200`), `/api/auth?action=signin` (`403 MIGRATED_CLAIM_REQUIRED`), `/api/data` (`401`), `/api/sync` (`401`), `/` (`200`).

### Requirements-to-Test Traceability Matrix

| Req / Rule | Unit / Component Tests (Vitest) | E2E Tests (`e2e/weave.spec.ts`) | Live API / DB Verification | Coverage Status |
|---|---|---|---|---|
| `FR-AUTH` (Login, Create, Join, Claim, `?demo=1`) | `AuthContext.test.tsx` (5 tests), `App.test.tsx` (3 tests) | Test 1 (tabs/validation/TE only) | Manual curl smoke (`signin` 403, `session` 200) | ⚠️ **Partial** — real Create/Join/Sign-In/Rotate against live Neon not automated |
| `FR-HOME` (Balance, With You, Profit toggle, Listen, Banner) | `App.test.tsx` | Tests 2, 8, 9 | Not automated | ⚠️ **Partial** — `Listen` speech API untested |
| `FR-DAILY` & `R-2` (`0–5`, `6+`, covering weaver, delete) | `rules.test.ts`, `App.test.tsx` | Test 3, Test 9 | Not automated | ✅ Demo E2E / ⚠️ Live API gap (`6+` keypad & daily delete not in E2E) |
| `FR-WARP` & `R-3`..`R-5` (colour cycle, `60–62`, finish) | `rules.test.ts`, `App.test.tsx` | Test 3 | Not automated | ⚠️ **Partial** — `Setup new warp` & `Finish warp early` modal not in E2E |
| `FR-BUYER` & `R-1`/`R-1a` (`PaidForSarees`, `Fill`, passbook) | `rules.test.ts`, `App.test.tsx` | Test 2, Test 6 | Not automated | ✅ Demo E2E / ⚠️ Live API gap |
| `FR-WEAVER` (search, filter, history, left/re-hire) | `rules.test.ts` (1 test) | Test 4 | Not automated | ✅ Demo E2E / ⚠️ Live API gap (Add/Edit Weaver form untested in E2E) |
| `FR-WAGES` & `R-6` (Mon–Sun, covering, advance cut) | `rules.test.ts` (4 tests), `App.test.tsx` | Test 5 | Not automated | ✅ Demo E2E / ⚠️ `Paid` toggle & Manage Weavers untested in E2E |
| `FR-EXPENSE` & `R-7`/`R-10` (incl. `Wages` calc) | `analytics.test.ts` (1 test) | Test 5 | Not automated | ✅ Demo E2E / ⚠️ Loom-switch rate bug (`QA-007`) |
| `FR-TOBUY` (`Mark Bought` → expense) | `App.test.tsx` | Test 5 | Not automated | ✅ Demo E2E / ⚠️ Live API gap |
| `FR-PROFIT` & `R-8` (Given/Received, Sunday rule) | `rules.test.ts` (1 test), `App.test.tsx` | Test 5 | Not automated | ✅ Demo E2E / ⚠️ Live API gap |
| `FR-DASH` (6 tabs, 4 periods, heatmap, rings) | `analytics.test.ts` | Test 8, Test 9 | Not automated | ⚠️ **Partial** — period filter switching & chart tooltips untested |
| `FR-LOAN` & `R-9` (add, pay EMI, split, overdue) | `analytics.test.ts` (3 tests) | Test 8 | Not automated | ⚠️ **Partial** — Edit/Close/Delete loan & orphan payment bug (`QA-004`) |
| `FR-LOOM` (CRUD, warp badge) | Indirectly via `App.test.tsx` | Test 9 (layout only) | Not automated | ❌ **Gap** — Loom add/edit/delete not covered by dedicated tests |
| `FR-ACT` & `R-11` (soft-delete, filters, actor) | `App.test.tsx` | Test 6 | Not automated | ✅ Demo E2E / ⚠️ Entity dropdown filter untested |
| `FR-CSV` (BOM, escape, Telugu, 11 tables) | `offlineAndCsv.test.ts` (2 tests) | Test 6 (download event only) | N/A (client-side) | ✅ Unit + E2E trigger |
| `FR-OFFLINE` (queue, flush, attempts, banners) | `offlineAndCsv.test.ts` (2 tests) | Test 7 (Demo Mode only) | Not automated | ⚠️ **Partial** — Real API sync & multi-org queue gap (`QA-002`) |
| `FR-I18N` & Theme (EN/TE, Dark Mode, `360px`) | `App.test.tsx` | Test 1, Test 9 | N/A | ✅ Covered (`QA-009` label defect) |
| **Security & Multi-Org Isolation** | `rlsSchema.test.ts` (7 static text checks) | None | `api/data` & `api/sync` `401` only | ❌ **Major Gap** — No automated 2-org live isolation test (`Org A` vs `Org B`) |

---

## 12. QA Defect & Risk Register (Code-Audited Findings — 2026-12-29)

| ID | Severity | Area / File | Finding & Impact | Recommended Fix |
|---|---|---|---|---|
| **QA-001** | **High** | Security / [api/auth.ts](file:///d:/WaveFlowGravity/api/auth.ts#L248) | **FIXED (2026-12-30):** `join-org` now enforces `role = 'Helper'` server-side and `LoginScreen.tsx` removes the `Owner` option. Co-Owner promotion deferred to Phase 3 Member Management. | Verified by static security test in `rlsSchema.test.ts` + E2E Test 1. |
| **QA-002** | **High** | Offline Data Safety / [WeaveStore.tsx](file:///d:/WaveFlowGravity/src/store/WeaveStore.tsx#L434), [offlineQueue.ts](file:///d:/WaveFlowGravity/src/lib/offlineQueue.ts) | **FIXED (2026-12-30):** Every queued op stores `unit_id`; `getPendingQueueItems/Count/clearOfflineQueue/flushOfflineQueue` filter strictly by active `unit_id`; `AppShell` warns via `ConfirmModal` before signing out with pending unsynced edits. | Verified by unit test in `offlineAndCsv.test.ts` + E2E Test 7. |
| **QA-003** | **Medium** | Auth / UX / [api/auth.ts](file:///d:/WaveFlowGravity/api/auth.ts#L311) | **OPEN (Phase 1):** No unauthenticated Forgot-Password flow on Neon; `change-password` API exists without UI. | Add *Change Password* modal + recovery flow in Phase 1. |
| **QA-004** | **Medium** | Data Integrity / [WeaveStore.tsx](file:///d:/WaveFlowGravity/src/store/WeaveStore.tsx#L1766) | **FIXED (2026-12-30):** `deleteLoan` atomically soft-deletes child `loan_payments` (logged in `activity_log`), and `analytics.ts` excludes orphaned payments whose parent loan is soft-deleted. | Verified by unit test in `analytics.test.ts`. |
| **QA-005** | **Medium** | Concurrency / [schema.sql](file:///d:/WaveFlowGravity/db/schema.sql), [api/sync.ts](file:///d:/WaveFlowGravity/api/sync.ts) | **OPEN (Phase 1):** No DB partial unique indexes on `daily_counts`/`wage_weeks` or `updated_at` optimistic concurrency check in `api/sync.ts`. | Add partial unique indexes + `updated_at` guard in Phase 1. |
| **QA-006** | **Medium** | Audit Integrity / [api/sync.ts](file:///d:/WaveFlowGravity/api/sync.ts#L123) | **FIXED (2026-12-30):** Server unconditionally enforces `entered_by: member.role` and `entered_by_name: member.username` from signed cookie. | Verified by static security test in `rlsSchema.test.ts`. |
| **QA-007** | **Medium** | Functional Bug / [ExpensesScreen.tsx](file:///d:/WaveFlowGravity/src/components/ExpensesScreen.tsx#L80) | **FIXED (2026-12-30):** `handleLoomChange` delegates to `handleWeaverChange`, syncing `ratePerSaree` and recalculating `amount` when switching looms under `Spend → Wages`. | Verified by regression test in `App.test.tsx`. |
| **QA-008** | **Medium** | Test Coverage / `e2e/` | **OPEN (Phase 1):** Demo E2E re-verified `9/9` post-Phase 0; live 4-persona `/api/*` + Neon multi-org E2E suite still to be built on an isolated Neon test branch. | Build `e2e/live-multi-org.spec.ts` in Phase 1. |
| **QA-009** | **Low** | i18n Defect / [te.ts](file:///d:/WaveFlowGravity/src/i18n/te.ts#L129-L132), [en.ts](file:///d:/WaveFlowGravity/src/i18n/en.ts#L70) | **FIXED (2026-12-30):** Telugu `home.amountOwed` / `speechOwedPrefix` updated to `వ్యాపారి బాకీ`; `auth.demoNote` updated (Supabase wording removed). | Verified via `tsc -b` + E2E Test 9. |
| **QA-010** | **Low** | Validation / UX / [LoanModals.tsx](file:///d:/WaveFlowGravity/src/components/LoanModals.tsx), [WeaveStore.tsx](file:///d:/WaveFlowGravity/src/store/WeaveStore.tsx#L1221), [AppShell.tsx](file:///d:/WaveFlowGravity/src/components/AppShell.tsx#L78-L83) | **FIXED (2026-12-30):** `PayEmiModal` warns on split mismatch + `addLoanPayment` clamps interest; `setWeaverActive` preserves original `joined_date`; `Rotate Invite Code` requires `ConfirmModal`. | Verified by build + manual code audit. |
| **QA-011** | **Low** | CSV Export / [csvExport.ts](file:///d:/WaveFlowGravity/src/lib/csvExport.ts) | Export omits `entered_by_name` (only outputs role `Owner`/`Helper`) and weaver profile fields (`phone`, `village`, `joined_date`, `left_date`). | Append columns or export per-table CSV sheets in a ZIP. |
| **QA-012** | **Low** | Scalability | `/api/data` loads all rows from all 11 tables; client caches whole DB in `localStorage` (~5 MB quota). Fine for 5–25 looms; risks lag/quota issues for 100-loom units over 1–2 years. | Add date-windowed pagination, IndexedDB storage cache, and server-side SQL rollups before targeting 100-loom factories. |
| **QA-013** | **Low** | UI/Logic Polish / [DashboardsScreen.tsx](file:///d:/WaveFlowGravity/src/components/DashboardsScreen.tsx), [HomeScreen.tsx](file:///d:/WaveFlowGravity/src/components/HomeScreen.tsx), [analytics.ts](file:///d:/WaveFlowGravity/src/lib/analytics.ts) | Hardcoded English strings (`Weave Intelligence`, `Adv:`); `HomeScreen` prints raw `item.action` (`create`/`update`); `netAfterLoansReceived` is calculated but not exposed in UI; `activeWarpsCount` includes active warps on soft-deleted looms; `App.test.tsx` emits 1 React `act(...)` warning; `units.default_language` (`'te'`) is unused by frontend. | Localize remaining labels, add Given/Received toggle on Overview net KPI, filter deleted looms from `activeWarpsCount`, wrap test updates cleanly. |
| **QA-014** | **Low** | Repo Hygiene | Unused `@supabase/supabase-js` dependency & `src/lib/supabase.ts`; outdated `README.md` (v1 Supabase); unused OTP i18n keys; untracked nested `WaveFlow/` folder inside `d:\WaveFlowGravity`; no GitHub↔Vercel auto-deploy link configured yet. | Remove dead Supabase client/dep after retiring backup, update `README.md`, remove nested `WaveFlow/` duplicate, connect Git auto-deploy if desired. |

---

## 13. QA Release Readiness Assessment

- **Current Verdict:** **GO for Controlled Pilot / Friend & Brother Testing** (5–25 loom units, trusted invite-code sharing).
- **Before Broad Multi-Company Public Release, Remediate:**
  1. `QA-001` (prevent unauthorized self-elevation to `Owner` on `join-org`),
  2. `QA-002` (isolate offline queue by `unit_id` so multi-org sign-in on shared phones cannot leak queued writes),
  3. `QA-004` (handle child `loan_payments` when soft-deleting a loan),
  4. `QA-003` (expose `Change Password` UI + forgotten-password recovery process),
  5. `QA-008` (execute automated 4-persona live API/Neon isolation & E2E regression suite).
- Also **re-run `e2e/weave.spec.ts` once** after the `?demo=1` and Workbox service-worker updates to refresh the E2E baseline.
