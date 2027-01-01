# Cyber Black Sentinel – Frontend

React + Vite + Tailwind CSS frontend for Cyber Black Sentinel V1.0.

## Current Phase Status
Phase 2 initialization only: renders a minimal foundation verification page (`Cyber Black Sentinel – Frontend Foundation Ready`). Module UIs, routing, and Supabase/Flask integration will be implemented in later phases.

## Directory Structure
- `public/`: Static public assets
- `src/assets/`: Logos and media assets
- `src/components/`: Shared UI primitives (`common/`, `layout/`, `shared/`)
- `src/layouts/`: Page layout wrappers
- `src/pages/`: Top-level route pages
- `src/modules/`: Six approved feature modules (`dashboard`, `log-analysis`, `threat-detection`, `decode`, `incident-management`, `automation-reports`)
- `src/services/`: API client and service wrappers
- `src/hooks/`: Custom React hooks
- `src/utils/`: Frontend helper utilities
- `src/styles/`: Tailwind CSS entry point

## Local Development Commands
```powershell
cd frontend
npm install
npm run dev
```

## Production Build
```powershell
cd frontend
npm run build
```
