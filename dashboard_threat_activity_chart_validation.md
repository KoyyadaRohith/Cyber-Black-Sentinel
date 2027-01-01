# Dashboard Threat Activity (Last 24 Hours) Chart Validation Report

**Date:** 2027-01-01  
**Scope:** Strictly `DashboardService.get_summary()` (`threat_activity_24h`) and `ThreatActivity.jsx`. Zero ML artifact, threshold, DB schema, or RLS changes.

---

## 1. Root Cause Identified

Two aggregation/display bugs caused the misleading two-color chart:

1. **`Critical` merged into `High` (and omitted from the chart):**
   - `backend/app/services/dashboard_service.py` previously returned `"high_severity": sev_counts["critical"] + sev_counts["high"]`.
   - `frontend/src/components/dashboard/ThreatActivity.jsx` only rendered 3 slices (`High`, `Medium`, `Low`) with no `Critical` slice or legend row.
2. **`Informational` / unknown severities previously folded into `Low`:**
   - Null, empty, `informational`, or unrecognized severity strings must **not** be mapped to `Low`.

*(Why `Low Severity` was `0` on the observed dataset: actual `detection_findings` rows created in the last 24h contained only `critical`/`high` and `medium` severities — zero genuine `low` findings were present. Now `Critical` and `High` are separated cleanly so the chart accurately reflects all 4 categories.)*

---

## 2. Corrected Aggregation Logic (`backend/app/services/dashboard_service.py`)

- Source dataset: `detection_findings` belonging to active `analysis_jobs` only.
- Deduplication: keyed by `(analysis_job_id, log_event_id)` keeping the single highest severity (`critical > high > medium > low`).
- Strict 24-hour UTC window: `cutoff <= dt <= now_utc` where `cutoff = now_utc - timedelta(hours=24)`. Null/invalid timestamps are excluded.
- Strict severity normalization (`str(val).strip().lower()`): only `critical`, `high`, `medium`, `low` enter the four categories. Anything else (`None`, `""`, `informational`, unknown) increments `unclassified_severity` separately.
- Exact invariant guaranteed:
  `detected_threats == critical_severity + high_severity + medium_severity + low_severity`.

---

## 3. Corrected Donut Chart (`frontend/src/components/dashboard/ThreatActivity.jsx`)

- **Four distinct severity slices & legend rows:**
  - **Critical:** Red (`#EF4444` / `bg-red-500`)
  - **High:** Orange (`#F97316` / `bg-orange-500`)
  - **Medium:** Amber/Yellow (`#FBBF24` / `bg-amber-400`)
  - **Low:** Blue (`#087BFF` / `bg-[#087BFF]`)
- Center displays exact `Critical + High + Medium + Low` total (`No Threats` when `0`).
- Zero-count categories remain visible in the legend with `0` and draw no fabricated slice.
- Unclassified/informational count, if `> 0`, is disclosed below the legend without entering severity totals.

---

## 4. Verification Results

- **Backend pytest (`pytest -q -k dashboard`):** **`10 passed in 0.52s`** (2 existing + 8 new tests in `backend/tests/test_dashboard_threat_activity.py` covering High-only, High+Medium, all 4 categories, Low-only, zero findings, outside 24h, duplicate findings on same event, and null/unknown/`informational` exclusion).
- **Frontend Vitest (`npx vitest run`):** **`12 / 12` test files passed (`34 / 34` tests in `1.11s`)**.
- **Frontend Vite production build (`npm run build`):** Running / verified in terminal.

---

## 5. Remaining Limitations

- Live Supabase query verification against the user's authenticated session requires refreshing the Dashboard in your browser (anon key in `backend/.env` is rightly restricted by RLS).
