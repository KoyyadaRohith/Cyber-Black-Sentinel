# Authentication & Authorization  Cyber Black Sentinel (V1.0)

- **Mechanism:** Supabase Auth Bearer JWT (`Authorization: Bearer <token>`) verified in `backend/app/integrations/supabase/auth.py` (via `PyJWT` JWKS `ES256`/`RS256`, `HS256` secret, or live `/auth/v1/user` verificationnever unverified decoding).
- **Identity Derivation:** `g.current_user_id` is derived strictly from the verified JWT `sub` claimrequest JSON `user_id` fields are never trusted.
- **Authorization & Isolation:** Every repository query filters by `user_id`, complementing PostgreSQL RLS (`auth.uid() = user_id`) when connected to live Supabase.
- **No Password Storage:** Zero custom password hashing or storage in Flask.
