# Cyber Black Sentinel – Settings Module
## Pre-Implementation Requirements Extraction & Technical Audit

**Audit Date:** 2026-12-24  
**Scope:** Full read-only technical audit of existing frontend, backend, database migrations, storage policies, security controls, and all six SOC modules.  
**Constraint Compliance:** No application code, database schemas, migrations, RLS policies, or configuration files were modified during this audit.

---

## 1. Executive Summary

Cyber Black Sentinel is a full-stack Security Operations Centre (SOC) workspace built with **React 18 + Vite 6 + Tailwind CSS v4** on the frontend, **Flask 3.1** on the backend, and **Supabase (Auth, PostgreSQL with RLS, Private Storage)** for identity, persistence, and file storage.

A Settings route (`/settings`), sidebar link, `SettingsPage.jsx`, `settingsService.js`, `SettingsService`, and an additive SQL migration (`08_PROFILE_SETTINGS_ADDITIVE.sql`) **already exist** in the repository, alongside a newly redesigned Profile & Account Security experience. However, several operational settings (timezone/date format, module-specific defaults such as threat provider preference, default incident sort/filter, Decode defaults, report PDF metadata/disposition defaults, and live wiring of saved preferences into all six modules) are **not yet wired end-to-end** or require confirmation before further implementation.

Notably:
- **No external email/push notification delivery service exists** (only a UI dropdown fed by `summary.recent_activities` on `DashboardPage.jsx` and preference booleans in `user_preferences`).
- **No `user_preferences` table or `avatars` bucket existed in the original 7-step core migrations (`00`–`07`)**; both are defined in the additive migration `08_PROFILE_SETTINGS_ADDITIVE.sql` and must be executed in the live Supabase SQL Editor if not yet applied.
- **No administrator/RBAC role table exists**; all authenticated users are scoped to their own records via `auth.uid() = user_id` RLS policies.

---

## 2. Existing Application Architecture

### 2.1 Technology Stack (Verified)
- **Frontend** (`frontend/package.json`):
  - React `^18.3.1`, React DOM `^18.3.1`
  - Vite `^6.0.7`
  - React Router DOM `^7.1.1`
  - Tailwind CSS `^4.0.0` (`@tailwindcss/vite`)
  - Framer Motion `^15.0.3`, Lucide React `^0.469.0`
  - Axios `^1.7.9`
  - `@supabase/supabase-js` `^2.120.1`
  - Vitest `^5.1.2`
- **Backend** (`backend/requirements.txt`):
  - Flask `3.1.0`, Flask-Cors `5.0.0`, `python-dotenv==1.0.1`
  - PyJWT `>=2.9.0`, httpx `>=0.27.0`
  - ReportLab `>=4.2.0`, pypdf `>=5.1.0`, PyYAML `>=6.0.0`
  - pandas `>=2.2.0`, numpy `>=1.26.0`, scikit-learn `>=1.5.0`, joblib `>=1.4.0`
  - `supabase>=2.10.0`

### 2.2 Main Folder Structure
- `frontend/src/App.jsx` — Route definitions (`ProtectedRoute` wraps all authenticated SOC routes)
- `frontend/src/context/` — `AuthContext.jsx`, `ThemeContext.jsx`
- `frontend/src/components/dashboard/` — `DashboardLayout.jsx`, `Sidebar.jsx`, `SidebarNavigation.jsx`, `TopBar.jsx`, `UserProfileMenu.jsx`
- `frontend/src/components/profile/` — `ProfileOverviewCard.jsx`, `PersonalInformationCard.jsx`, `AccountInformationCard.jsx`, `SecurityInformationCard.jsx`
- `frontend/src/pages/` — `DashboardPage.jsx`, `LogAnalysisPage.jsx`, `ThreatDetectionPage.jsx`, `DecodePage.jsx`, `IncidentManagementPage.jsx`, `AutomationReportsPage.jsx`, `ProfilePage.jsx`, `SettingsPage.jsx`, plus public landing/auth pages
- `frontend/src/services/` — `apiClient.js`, `authService.js`, `profileService.js`, `settingsService.js`, `dashboardService.js`, `logAnalysisService.js`, `threatDetectionService.js`, `incidentService.js`, `reportsService.js`, `supabaseService.js`, and `decode/*`
- `backend/app/routes/` — `health.py`, `profiles.py`, `dashboard.py`, `log_analysis.py`, `threat_detection.py`, `incidents.py`, `reports.py`
- `backend/app/services/` — `profile_service.py`, `settings_service.py`, `dashboard_service.py`, `log_service.py`, `detection_service.py`, `ml_service.py`, `threat_investigation_service.py`, `incident_service.py`, `report_service.py`, `pdf_service.py`
- `backend/app/repositories/` — `base.py` (`SupabaseRestClient` + `InMemoryStore`), `profile_repository.py`, `storage_repository.py`, `log_repository.py`, `threat_repository.py`, `incident_repository.py`, `report_repository.py`
- `backend/app/middleware/` — `authentication.py` (`@require_auth`), `error_handlers.py`
- `backend/app/utils/` — `pagination.py`, `responses.py`, `validators.py`
- `backend/migrations/` — `00_DATABASE_PREFLIGHT.sql` through `07_DATABASE_VERIFICATION.sql`, plus `08_PROFILE_SETTINGS_ADDITIVE.sql`

### 2.3 Existing Settings Route & Sidebar Integration
- **Route:** `/settings` registered in `frontend/src/App.jsx` inside `<ProtectedRoute><SettingsPage /></ProtectedRoute>`.
- **Sidebar:** `SYSTEM_ITEMS` in `frontend/src/components/dashboard/SidebarNavigation.jsx` contains `{ id: 'setting', label: 'Setting', icon: Settings, implemented: true }`.
- **Navigation Handler:** `frontend/src/components/dashboard/DashboardLayout.jsx` routes `item.id === 'setting'` to `/settings`.

### 2.4 Authentication, Theme & API Architecture
- **Auth:** Supabase Auth (`@supabase/supabase-js`) managed in `frontend/src/context/AuthContext.jsx`; backend verifies Bearer JWT/JWKS via `@require_auth` (`backend/app/middleware/authentication.py`).
- **Theme:** `frontend/src/context/ThemeContext.jsx` toggles the `dark` class on `document.documentElement` and persists `cbs_theme` in `localStorage`.
- **API Client:** Axios instance in `frontend/src/services/apiClient.js` injects Supabase JWTs and communicates with Flask `/api/v1/*` routes.

---

## 3. Existing Settings Functionality

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Light / Dark Theme | Appearance | Implemented | `frontend/src/context/ThemeContext.jsx`, `frontend/src/pages/SettingsPage.jsx` | LocalStorage (`cbs_theme`) + Supabase (`user_preferences.appearance.theme`) | Reuse & sync on login |
| Compact Sidebar Default | Appearance | Partial | `frontend/src/pages/SettingsPage.jsx`, `frontend/src/components/dashboard/DashboardLayout.jsx` (uses local `useState(false)`) | Supabase (`user_preferences.appearance.sidebar_collapsed`) | Extend `DashboardLayout` to hydrate from saved preference |
| Default Landing Module | General | Partial | `frontend/src/pages/SettingsPage.jsx`, `backend/app/services/settings_service.py` | Supabase (`user_preferences.general.default_landing_page`) | Extend `LoginPage` redirect to read preference |
| Items Per Page (Pagination) | General | Partial | `backend/app/utils/pagination.py` (default `25`, max `100`), `SettingsPage.jsx` (`10`/`25`/`50`) | Supabase (`user_preferences.general.items_per_page`) | Extend list pages to apply saved limit |
| Auto-Refresh Toggle | General | Partial | `SettingsPage.jsx`, `settings_service.py` | Supabase (`user_preferences.general.auto_refresh_enabled`) | Extend `DashboardPage` only if polling is approved |
| Session Timeout Preference | Security | Partial | `SettingsPage.jsx`, `settings_service.py` (`15`/`30`/`60`/`120` min) | Supabase (`user_preferences.security.session_timeout_minutes`) | Extend with optional inactivity warning (do not bypass JWT expiry) |
| Confirm Before Delete | Security | Partial | `SettingsPage.jsx`, `settings_service.py` | Supabase (`user_preferences.security.require_confirm_on_delete`) | Reuse & apply to destructive actions across modules |
| Notification Preferences | Notifications | Partial | `SettingsPage.jsx`, `settings_service.py` (4 boolean flags) | Supabase (`user_preferences.notifications`) | Reuse as preference flags only (no email/push delivery) |
| Application Language | Language | Partial | `SettingsPage.jsx`, `settings_service.py` (`en`, `es`, `fr`, `de`, `hi`, `te`) | Supabase (`user_preferences.app_language`) | Keep independent; add i18n library only if approved |
| Report Language | Language | Partial | `SettingsPage.jsx`, `settings_service.py` (`en`, `es`, `fr`, `de`, `hi`, `te`) | Supabase (`user_preferences.report_language`) | Keep independent from `app_language`; wire to PDF generator when localized |
| Timezone & Date Format | General | Not Implemented | Uses browser default `toLocaleString()` in `profileService.js` | None | Extend in `user_preferences.general` |
| Table Density | General | Not Implemented | Not present in any module | None | Optional low-priority enhancement |

---

## 4. Database and Supabase Findings

### 4.1 Core Tables Verified (`backend/migrations/01_CORE_SCHEMA.sql`)
1. `public.profiles` — `user_id` (UUID PK -> `auth.users(id)`), `display_name`, `avatar_url`, `created_at`, `updated_at`.
2. `public.analysis_jobs` — Log Analysis job metadata, storage bucket/path, format, counts, `summary` JSONB.
3. `public.log_events` — Normalized log records and ML predictions/scores.
4. `public.detection_findings` — `ml_anomaly` vs `rule_based` findings.
5. `public.sigma_rules` — Read-only enabled rules for authenticated users.
6. `public.rule_matches` — Matched Sigma rules per job/event.
7. `public.threat_investigations` — Threat Detection investigations.
8. `public.threat_indicators` — Validated IOCs (`ip`, `domain`, `url`, `hash`).
9. `public.threat_intel_lookups` — Provider lookup records (`whois`, `virustotal`, `abuseipdb`).
10. `public.incidents` — Incident records (`CBS-000001` sequence, lowercase enums).
11. `public.incident_evidence` — Linked evidence items.
12. `public.security_reports` — Generated/uploaded PDF report metadata and storage path.
13. `public.security_report_sources` — Source lineage for consolidated reports.

### 4.2 Additive Preferences Table (`backend/migrations/08_PROFILE_SETTINGS_ADDITIVE.sql`)
- `public.user_preferences` — `user_id` (PK -> `auth.users(id)`), `general` JSONB, `appearance` JSONB, `security` JSONB, `notifications` JSONB, `app_language` TEXT, `report_language` TEXT, `created_at`, `updated_at`.
- **Important:** This file is additive and separate from core scripts `00`–`07`. Verify it has been executed in the target Supabase project before relying on cloud persistence.

### 4.3 RLS Policies Verified (`04_RLS_POLICIES.sql` & `08_PROFILE_SETTINGS_ADDITIVE.sql`)
- All user-owned tables enforce `user_id = (SELECT auth.uid())` for `authenticated`.
- `public.profiles`: `SELECT`, `INSERT`, `UPDATE` in `04_RLS_POLICIES.sql` (note: `DELETE` policy for `profiles` is not defined in `04_RLS_POLICIES.sql` — verify before relying on `DELETE /api/v1/profile` against live Supabase PostgreSQL).
- `public.user_preferences`: `SELECT`, `INSERT`, `UPDATE`, `DELETE` in `08_PROFILE_SETTINGS_ADDITIVE.sql`.
- `public.sigma_rules`: Read-only (`is_enabled = TRUE`) for `authenticated`.

### 4.4 Storage Buckets Verified (`06_STORAGE_POLICY_SETUP.sql` & `08_PROFILE_SETTINGS_ADDITIVE.sql`)
- `security-logs` (private, 25 MB limit, owner-scoped by first path segment = `auth.uid()`).
- `security-reports` (private, 25 MB limit, `application/pdf`, owner-scoped).
- `avatars` (private, 2 MB limit, `image/png`, `image/jpeg`, `image/webp`, owner-scoped; defined in `08_PROFILE_SETTINGS_ADDITIVE.sql`).

### 4.5 Notification & Missing Tables
- **No `notifications` or `notification_logs` table exists** in the database.
- **No `email_preferences` / `webhooks` / `audit_logs` table exists.**

### 4.6 Persistence Assessment
- Core preferences (`general`, `appearance`, `security`, `notifications`, `app_language`, `report_language`) **can be stored in Supabase** via `public.user_preferences` once `08_PROFILE_SETTINGS_ADDITIVE.sql` is applied.
- Instant pre-auth theme flash prevention remains best handled with `localStorage` (`cbs_theme`) mirrored to `user_preferences.appearance.theme`.
- Extended cosmetic profile extras (`username`, `phone`, `title`, `organization`, `location`, `bio`) currently use Supabase `user_metadata` + `localStorage` (`cbs_profile_extras_<userId>`), since `public.profiles` only has `display_name` and `avatar_url`.

---

## 5. Dashboard Settings Requirements

Existing endpoint: `GET /api/v1/dashboard/summary` (`backend/app/routes/dashboard.py`). Currently accepts no query parameters (no date-range filter yet).

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Default Landing Module | Dashboard | Partial | `SettingsPage.jsx`, `settings_service.py` | Supabase (`user_preferences.general`) | Extend `LoginPage` to redirect to preferred module |
| Auto-Refresh Toggle | Dashboard | Partial | `SettingsPage.jsx`, `settings_service.py` | Supabase (`user_preferences.general`) | Extend `DashboardPage` with explicit interval if approved |
| Date-Range Preference | Dashboard | Not Implemented | `dashboard.py` has no date-range param | None | Do Not Implement until `dashboard_service` supports date filtering |
| Widget Visibility Customization | Dashboard | Not Implemented | `DashboardPage.jsx` | None | Do Not Implement (low ROI for current V1 scope) |

---

## 6. Log Analysis Settings Requirements

Existing routes: `POST/GET /api/v1/log-analysis/jobs`, `/events`, `/findings`, `/iocs`, `/pdf` (`backend/app/routes/log_analysis.py`).
- Allowed extensions (`backend/app/config.py`): `.json`, `.jsonl`, `.log`, `.txt`. Max upload: `25 MB` (`MAX_UPLOAD_MB`).
- Supported filters: `search`, `status`, `format`, `date_from`, `date_to`, `event_source`, `event_type`, `event_id`, `hostname`, `username`, `source_ip`, `destination_ip`, `ml_prediction`, `finding_source`, `severity`.
- Pagination: `parse_pagination` (`default_limit=25`, `max_limit=100`).

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Default Events/Jobs Page Size | Log Analysis | Partial | `backend/app/utils/pagination.py`, `SettingsPage.jsx` | Supabase (`user_preferences.general.items_per_page`) | Extend `LogAnalysisPage` to read saved limit |
| Default Findings Filter (`ml_anomaly` vs `rule_based`) | Log Analysis | Not Implemented | `log_analysis.py` | None | Extend optionally as saved UI default |
| Upload Size Limit Config | Log Analysis | Implemented (Server Env) | `backend/app/config.py` (`MAX_UPLOAD_MB=25`) | Env Var | Do Not Implement (Admin/Server-only) |
| Allowed File Extensions | Log Analysis | Implemented (Server Env) | `backend/app/config.py` | Env Var | Do Not Implement (Admin/Server-only) |

---

## 7. Threat Detection Settings Requirements

Existing routes: `POST/GET /api/v1/threat-investigations`, `/tools/<tool_name>`, `/run-overall`, `/import-pdf`, `/pdf` (`backend/app/routes/threat_detection.py`).
- Approved providers (`backend/app/utils/validators.py`): `APPROVED_THREAT_TOOLS = ("whois", "virustotal", "abuseipdb")`.
- Note: `abuseipdb` applies to IP indicators only (`threat_investigation_service.py`).
- Live provider API keys are backend environment variables — never exposed to frontend.

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Default Investigation Page Size | Threat Detection | Partial | `threat_detection.py`, `SettingsPage.jsx` | Supabase (`user_preferences.general.items_per_page`) | Extend `ThreatDetectionPage` to use saved limit |
| Default Selected Providers (`whois`, `virustotal`, `abuseipdb`) | Threat Detection | Not Implemented | `validators.py`, `threat_investigation_service.py` | None | Extend as optional preference (`user_preferences`) |
| Provider API Keys (VT / AbuseIPDB) | Threat Detection | Server Env Only | Backend `.env` / environment | Env Var | Do Not Implement in user UI (Admin/Server-only) |

---

## 8. Decode Settings Requirements

All Decode operations are **pure client-side Web Crypto / JS** (`frontend/src/services/decode/*`):
- **Encoding/Decoding** (`encodeDecodeService.js`): `base64`, `url`, `hex`, `html`, `unicode`.
- **Hash Analysis** (`hashAnalyzerService.js`): `SHA-256` (recommended), `SHA-1` (legacy), `MD5` (legacy). Browser file cap: `50 MB`.
- **JWT Inspection** (`jwtInspectorService.js`): Decode-only (explicitly warns: *"Decoded only – signature not verified"*).
- **AES-256-GCM** (`aesGcmService.js`): Format `cbs-aes-gcm-v1`, PBKDF2-SHA256 (`600000` iterations, 16-byte salt, 12-byte IV) or raw 256-bit key.

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Default Encoding Format | Decode | Not Implemented | `encodeDecodeService.js` | None | Optional low-priority LocalStorage preference |
| Default Hash Algorithm (`SHA-256` / `SHA-1` / `MD5`) | Decode | Not Implemented | `hashAnalyzerService.js` | None | Optional preference (default `SHA-256`) |
| JWT Signature Verification Toggle | Decode | Not Supported | `jwtInspectorService.js` (decode-only by design) | None | Do Not Implement (misleading without key mgmt) |
| PBKDF2 Iteration Downgrade | Decode | Fixed Secure Default (`600000`) | `aesGcmService.js` | Code Constant | Do Not Implement (security risk to lower) |

---

## 9. Incident Management Settings Requirements

Existing routes: `POST/GET/PATCH/DELETE /api/v1/incidents`, `/overview`, `/evidence`, `/pdf` (`backend/app/routes/incidents.py`).
- **Valid Statuses** (`validators.py`): `open`, `investigating`, `resolved`.
- **Valid Severities** (`validators.py`): `low`, `medium`, `high`, `critical`.
- **Valid Source Modules** (`validators.py`): `log_analysis`, `threat_detection`, `decode`, `manual`.
- **Sorting:** `sort_by` (default `created_at`), `sort_order` (`desc` / `asc`).
- **Pagination:** `parse_pagination` (default `25`, max `100`).

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Default Incidents Page Size | Incident Management | Partial | `incidents.py`, `SettingsPage.jsx` | Supabase (`user_preferences.general.items_per_page`) | Extend `IncidentManagementPage` to apply saved limit |
| Default Sort Order (`asc`/`desc`) | Incident Management | Not Implemented | `incidents.py` (defaults to `created_at desc`) | None | Optional preference in `user_preferences` |
| Default Filter by Status/Severity | Incident Management | Not Implemented | `incidents.py` | None | Optional preference in `user_preferences` |
| Custom Incident Status Workflows | Incident Management | Fixed DB Enum | `01_CORE_SCHEMA.sql` / `validators.py` | DB Constraint | Do Not Implement (requires schema change) |

---

## 10. Automation & Reports Settings Requirements

Existing routes: `POST/GET/DELETE /api/v1/reports`, `/overview`, `/sources`, `/download`, `/upload`, `/consolidate` (`backend/app/routes/reports.py`).
- **Supported format:** PDF only (`application/pdf`, generated via ReportLab).
- **Preview vs Download:** `?inline=1` returns `Content-Disposition: inline`, otherwise `attachment`.
- **Report Categories:** `log_analysis`, `threat_detection`, `incident`, `overall`, `custom`.

| Feature | Module | Current Status | Existing Location | Persistence | Recommendation |
|---|---|---|---|---|---|
| Report Language Preference | Automation & Reports | Partial | `SettingsPage.jsx`, `settings_service.py` (`report_language`) | Supabase (`user_preferences.report_language`) | Reuse & keep independent from `app_language` |
| Default PDF Disposition (`inline` vs `attachment`) | Automation & Reports | Partial | `reports.py` (`?inline=1`) | None | Extend optionally as preference |
| Default Reports Page Size | Automation & Reports | Partial | `reports.py`, `SettingsPage.jsx` | Supabase (`user_preferences.general.items_per_page`) | Extend `AutomationReportsPage` |
| CSV / DOCX / HTML Export Formats | Automation & Reports | Not Implemented | PDF-only via ReportLab | None | Do Not Implement (unsupported by backend) |
| Scheduled Automated Report Emails | Automation & Reports | Not Implemented | No scheduler or SMTP | None | Do Not Implement |

---

## 11. Notification Infrastructure

- **In-App Notifications:** `TopBar.jsx` renders a bell dropdown populated strictly from `notifications` prop. On `DashboardPage.jsx`, this is fed by `summary?.recent_activities || []`. Other pages pass no notifications.
- **Email Notification Integration:** **NOT IMPLEMENTED.** No SMTP client, Resend/SendGrid SDK, or background email worker exists in `backend/requirements.txt` or `backend/app/`.
- **Push / Webhook / Slack Integration:** **NOT IMPLEMENTED.**
- **Notification Storage:** **NONE** (no `notifications` table exists). Only user preference booleans exist in `user_preferences.notifications`.

| Channel | Current Status | Backend Service Exists? | Recommendation |
|---|---|---|---|
| In-App Activity Feed (`TopBar` Bell) | Implemented (Dashboard only) | Partial (`recent_activities`) | Reuse; clearly label as activity feed |
| Notification Preference Toggles | Implemented | Yes (`user_preferences`) | Keep disclaimer that delivery is not enabled |
| Email Alerts (SMTP / API) | Not Implemented | No | Do Not Claim / Defer |
| Push / Browser / Webhook Alerts | Not Implemented | No | Do Not Implement |

---

## 12. Security and Privacy Requirements

- **Authentication & Sessions:** Supabase Auth with JWT verification (`@require_auth`). Active session expiry and `Sign Out of Other Sessions` (`scope: 'others'`) are implemented in `SecurityInformationCard.jsx`.
- **Password Management:** Re-authenticates current password via `signIn` before calling Supabase `updatePassword`. No plaintext passwords stored.
- **Data Ownership & RLS:** All queries use user-scoped `access_token` via `SupabaseRestClient` so PostgreSQL RLS enforces ownership.
- **Private Avatar Storage:** `avatars` bucket uses `public = false`, magic-bytes verification, MIME allowlist, and 2 MB cap.
- **Safe Preference Reset:** Can safely add a "Reset Preferences to Defaults" button targeting only `public.user_preferences` without touching `public.profiles` or SOC records.
- **Administrator-Only Settings (MUST NOT expose to SOC analysts):**
  - Threat intel API keys (VirusTotal, AbuseIPDB)
  - Supabase URL / keys / JWT secrets
  - Upload file size limits (`MAX_UPLOAD_MB`) & allowed extensions
  - Sigma rule enabling/disabling (`public.sigma_rules` is read-only for analysts)
  - Storage bucket quotas & RLS policies

---

## 13. Recommended Settings Page Structure

The existing 6-category structure in `frontend/src/pages/SettingsPage.jsx` aligns cleanly with project capabilities:
1. **General** — Default landing module, default pagination (`10`/`25`/`50`), auto-refresh preference, timezone/date format.
2. **Appearance** — Light/Dark theme (synced with `ThemeContext`), compact sidebar default.
3. **Security** — Password update, email verification, active sessions (`SecurityInformationCard`), session timeout preference, confirm-before-delete safeguard.
4. **Notifications** — Preference toggles (`security_alerts`, `critical_risk_alerts`, `incident_updates`, `general_notifications`) with transparent non-delivery notice.
5. **Language** — Independent **Application Language** and **Report Language** selectors.
6. **Account** — Registered email summary, link to `/profile`, safe **Reset Preferences**, and explicit-confirmation **Delete Profile Record**.

---

## 14. Existing Features That Must Be Reused

- `frontend/src/context/ThemeContext.jsx` (`useTheme`)
- `frontend/src/context/AuthContext.jsx` (`useAuth`)
- `frontend/src/components/profile/SecurityInformationCard.jsx`
- `frontend/src/services/settingsService.js`
- `frontend/src/services/profileService.js`
- `backend/app/services/settings_service.py`
- `backend/app/services/profile_service.py`
- `backend/app/routes/profiles.py`
- `backend/migrations/08_PROFILE_SETTINGS_ADDITIVE.sql`

---

## 15. Unsupported Features and Technical Limitations

- External email / SMTP / push / Slack / webhook notification delivery
- Non-PDF report exports (CSV, DOCX, HTML)
- Scheduled recurring report generation (cron/worker)
- Full multi-language UI translation (no `i18next` / translation catalogs installed yet)
- JWT cryptographic signature verification (Decode module is decode-only by design)
- Custom incident status/severity enums (constrained by DB `CHECK` constraints)
- Multi-tenant / RBAC admin management UI (no roles table exists)
- Dashboard date-range filtering API (not supported by `/api/v1/dashboard/summary`)

---

## 16. Missing Dependencies and Integration Requirements

1. **Apply `backend/migrations/08_PROFILE_SETTINGS_ADDITIVE.sql`** in the live Supabase SQL Editor (creates `public.user_preferences` + private `avatars` bucket + RLS).
2. **Verify `DELETE` RLS policy on `public.profiles`** in live Supabase if `DELETE /api/v1/profile` will be enabled in production (`04_RLS_POLICIES.sql` only creates `SELECT`, `INSERT`, `UPDATE`).
3. **Optional i18n dependency** (e.g., `i18next` + `react-i18next`) only if full UI/report localization beyond storing language preferences is approved.
4. **No new backend packages required** for core settings persistence, timezone formatting, pagination defaults, or safe reset.

---

## 17. Final Implementation Recommendations

### Top 10 Most Important Settings Options to Implement/Finalize First

1. **Light / Dark Theme (Synced)** — Connect `ThemeContext` (`cbs_theme`) directly with `user_preferences.appearance.theme` on login so theme persists across devices.
2. **Default Items Per Page (`10` / `25` / `50`)** — Hydrate `LogAnalysisPage`, `ThreatDetectionPage`, `IncidentManagementPage`, and `AutomationReportsPage` with the saved `items_per_page`.
3. **Default Landing Module** — Route authenticated users after login to their saved `default_landing_page` instead of hardcoding `/workspace`.
4. **Compact Sidebar Default** — Hydrate `DashboardLayout`'s initial `sidebarCollapsed` state from `user_preferences.appearance.sidebar_collapsed`.
5. **Timezone & Date Format Preference** — Add `timezone` (e.g., `UTC`, `Asia/Kolkata`, `Local`) and `date_format` to `user_preferences.general` and use a shared formatter across all timestamp displays.
6. **Confirm Before Delete Safeguard** — Honor `user_preferences.security.require_confirm_on_delete` in destructive actions (incidents, reports, avatars, profile).
7. **Independent Application & Report Language** — Keep `app_language` and `report_language` strictly separated (already persisted independently in `user_preferences`).
8. **Notification Preference Flags (with Honest Disclaimer)** — Keep the 4 preference toggles while transparently indicating external email/push delivery is not enabled.
9. **Default Threat Detection Providers / Report PDF Disposition** — Save preferred IOC providers (`whois`, `virustotal`, `abuseipdb`) and PDF preview mode (`inline` vs `attachment`).
10. **Safe Reset Preferences to Defaults** — Add a one-click reset button affecting only `user_preferences` (never touching `profiles`, auth, or SOC data).

---

*End of audit report. No application code, schemas, migrations, or configurations were modified. Awaiting project-owner approval before proceeding with any further implementation.*
