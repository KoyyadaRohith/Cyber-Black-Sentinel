# Cyber Black Sentinel — Production Environment Variables Manifest

> **Security Notice:** Variable names and guidance only. Zero actual secret values are stored in this document or in Git. Configure real values inside your Vercel / backend hosting dashboard.

## 1. Frontend Public Configuration (`frontend/` — Vercel Project A)

Only intentionally public configuration may use the `VITE_` prefix.

| Variable | Required | Visibility | Purpose | Example / Notes |
| --- | --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Public | Supabase project URL | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Public | Supabase publishable client key (preferred) | From Supabase Dashboard → Settings → API |
| `VITE_SUPABASE_ANON_KEY` | Fallback | Public | Legacy anon key fallback if publishable key is unavailable | Optional |
| `VITE_API_BASE_URL` | Yes | Public | HTTPS URL of the deployed Flask backend API | `https://<backend-api-domain>` (no trailing slash) |

**Forbidden in Frontend:** `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`, `FLASK_SECRET_KEY`.

---

## 2. Backend Private Configuration (`backend/` — Persistent Python Host)

All variables below are strictly server-side.

| Variable | Required | Visibility | Purpose | Notes |
| --- | --- | --- | --- | --- |
| `FLASK_ENV` | Yes | Private | Runtime environment | Set to `production` |
| `FLASK_HOST` | Yes | Private | Bind interface | `0.0.0.0` in container/platform runtime |
| `FLASK_PORT` | Yes | Private | Listen port | Platform-provided `$PORT` or `5000` |
| `FLASK_SECRET_KEY` | Yes | Private | Flask session / signing secret | Strong random 32+ byte secret |
| `CORS_ORIGINS` | Yes | Private | Comma-separated allowed frontend origins | Exact HTTPS production & preview URLs only (no `*`) |
| `MAX_UPLOAD_MB` | Yes | Private | Max upload validation limit | `25` |
| `SUPABASE_URL` | Yes | Private | Supabase project URL | `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Optional | Private | Supabase publishable key | If used by backend REST client |
| `SUPABASE_ANON_KEY` | Yes | Private | Supabase anon key | Used alongside user JWT for RLS-scoped calls |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Private | Server-only admin key | Strictly backend-only; do not expose or bypass user ownership checks |
| `SUPABASE_JWT_SECRET` | Optional | Private | HS256 JWT verification secret | Used if JWKS (`SUPABASE_JWKS_URL`) is not set |
| `SUPABASE_JWKS_URL` | Optional | Private | Supabase JWKS endpoint for ES256/RS256 token verification | `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` |
| `SUPABASE_STORAGE_LOGS_BUCKET` | Yes | Private | Private bucket for uploaded logs | Default: `security-logs` |
| `SUPABASE_STORAGE_REPORTS_BUCKET` | Yes | Private | Private bucket for generated PDFs | Default: `security-reports` |
| `SUPABASE_STORAGE_AVATARS_BUCKET` | Optional | Private | Bucket for user profile avatars | Default: `avatars` |
| `VIRUSTOTAL_API_KEY` | Optional | Private | VirusTotal v3 lookup key | Required for live VT lookups; never exposed to client |
| `ABUSEIPDB_API_KEY` | Optional | Private | AbuseIPDB v2 lookup key | Required for live AbuseIPDB lookups; never exposed to client |
| `MONITORED_HOST_IP` | Optional | Private | Trusted monitored host IP for Linux `auditd` destination enrichment | Never copies `addr` into `destination_ip` |

---

## 3. Setting Variables in Vercel (Frontend Project)

1. Open your Vercel project → **Settings** → **Environment Variables**.
2. Add each `VITE_*` variable separately for **Production** and **Preview**.
3. Set `VITE_API_BASE_URL` to the exact HTTPS URL of your deployed Flask backend.
4. Trigger a redeploy so Vite bakes the updated `VITE_*` variables into `dist/`.
