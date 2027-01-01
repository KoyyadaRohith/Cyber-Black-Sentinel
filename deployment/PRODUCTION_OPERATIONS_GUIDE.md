# Cyber Black Sentinel — Production Operations Guide

## 1. Local Development

### Backend
```powershell
cd backend
.\.venv\Scripts\python.exe run.py
```
Runs at `http://127.0.0.1:5000`. Health endpoints:
- `GET /health`
- `GET /health/supabase`

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Runs at `http://127.0.0.1:5173`.

## 2. Running Automated Tests & Production Build

```powershell
# Backend
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Frontend tests & build
cd frontend
npx vitest run
npm run build
```

## 3. Environment Configuration

Use [`production_environment_variables.md`](production_environment_variables.md) for exact variable names. Never commit `.env` or `.env.local` files.

## 4. Deployment & Updates

1. Work on a feature/fix branch off the release branch.
2. Run `pytest`, `npx vitest run`, and `npm run build`.
3. Push to GitHub and open a PR.
4. Deploy Preview on Vercel (`frontend/`) and verify auth, API CORS, log analysis, Incident Management, and Documentation PDF preview/download.
5. Promote verified build to Production and tag the commit.

## 5. Rollback Procedure

- **Frontend (Vercel):** Open Vercel → **Deployments** → select previous healthy deployment → **Promote to Production**.
- **Backend:** Redeploy previous healthy container image/commit on your Python host.
- **Database:** No destructive migrations are run automatically; always review SQL before applying.

## 6. Common Troubleshooting

- **CORS error in browser:** Ensure `CORS_ORIGINS` on the backend includes the exact HTTPS Vercel origin (no trailing slash, no `*`).
- **403 / empty data:** Verify user JWT and Supabase RLS policies; never disable RLS.
- **TI lookup returns `UNKNOWN`:** Confirm `VIRUSTOTAL_API_KEY` / `ABUSEIPDB_API_KEY` are set backend-side and check provider rate limits (VT public API: 4 req/min).
- **Large log upload failure:** Verify reverse-proxy/platform body size limit matches `MAX_UPLOAD_MB=25`, or switch to direct signed Supabase Storage uploads.
