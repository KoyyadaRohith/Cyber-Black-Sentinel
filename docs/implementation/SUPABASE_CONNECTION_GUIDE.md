# Supabase Connection Guide  Cyber Black Sentinel (V1.0)

## 1. Local Environment Setup (Owner Action)

Do **not** commit real keys or paste secrets into chat or source files. Configure your local ignored environment files directly:

1. **Frontend (`frontend/.env.local`):** Copy `frontend/.env.example` and populate:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY` if legacy)
   - `VITE_API_BASE_URL=http://127.0.0.1:5000`
2. **Backend (`backend/.env`):** Copy `backend/.env.example` and populate:
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY` (and/or `SUPABASE_ANON_KEY`)
   - `SUPABASE_JWKS_URL` (for asymmetric JWKS verification) or `SUPABASE_JWT_SECRET` (if HS256)

## 2. Verify Connection Health
Start the Flask backend and call:
- `GET http://127.0.0.1:5000/api/health`
- `GET http://127.0.0.1:5000/api/health/supabase`
