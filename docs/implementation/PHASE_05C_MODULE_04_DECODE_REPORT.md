# Phase 5C – Module 04: Decode Completion Report

## 1. Overview & Four Implemented Utilities
Implemented **Module 04: Decode** (`/decode`) inside the Cyber Black Sentinel application shell (`DashboardLayout`), providing four 100% browser-local utilities without external decoding APIs, backend decode routes, or new database tables:

1. **Encode & Decode (`EncodeDecodeWorkspace.jsx` / `encodeDecodeService.js`)**
   - Supports **Base64** (UTF-8 safe, strict padding/character checks), **URL Encoding** (`encodeURIComponent` / `decodeURIComponent`), **Hexadecimal** (even byte-pair validation + UTF-8 decoding), **HTML Entities** (named, decimal, hex — strictly plain-text output, never inserted into DOM), and **Unicode** (`\uXXXX` / `\u{XXXXX}` escapes + code-point inspection including supplementary characters).
2. **Hash Analyzer (`HashAnalyzerWorkspace.jsx` / `hashAnalyzerService.js`)**
   - Supports **SHA-256** and **SHA-1** via browser native Web Crypto API (`crypto.subtle.digest`) and **MD5** via a pure-JS RFC 1321 implementation (`md5Bytes`).
   - Supports Text Input, File Input (50 MB browser memory cap without silent truncation), and Hash Comparison (case-normalized hex length validation, Match / No Match).
   - Displays legacy collision warning for MD5 and SHA-1, recommending SHA-256.
3. **JWT Inspector (`JWTInspectorWorkspace.jsx` / `jwtInspectorService.js`)**
   - Decodes 3-segment JWTs (`header.payload.signature`) locally, formats Header and Payload JSON, inspects standard claims (`iss`, `sub`, `aud`, `iat`, `exp`, `nbf`, `jti`) with ISO timestamp formatting and malformed-timestamp warnings.
   - Enforces the mandatory warning **"Decoded only – signature not verified."** and clears token state on Clear or unmount.
4. **AES-256-GCM Encryption & Decryption (`EncryptionWorkspace.jsx` / `aesGcmService.js`)**
   - Uses browser Web Crypto API (`AES-GCM`, 256-bit key, 96-bit fresh random IV per encryption, 128-bit authentication tag).
   - Supports **Passphrase mode** (`PBKDF2-HMAC-SHA256`, `600,000` iterations, 128-bit random salt) and **256-bit Raw Key mode** (`generateRandomKeyBase64`).
   - Outputs versioned JSON payload (`cbs-aes-gcm-v1`), rejects tampered ciphertext/IV or wrong keys without releasing plaintext, and supports `.json` encrypted download.

---

## 2. Dependencies, Browser APIs & Sensitive-Data Handling
- **Dependencies Introduced:** None (`0` new npm packages).
- **Browser APIs Used:** `crypto.subtle` (`digest`, `importKey`, `deriveKey`, `encrypt`, `decrypt`), `crypto.getRandomValues`, `TextEncoder`, `TextDecoder`, `Blob` / `URL.createObjectURL`, `navigator.clipboard`.
- **Sensitive-Data Policy:** No decoded content, plaintext, passphrases, encryption keys, or JWTs are persisted to `localStorage`, `sessionStorage`, Supabase, or console logs. The right-hand Session Metadata panel records in-memory `{ utility, operation, timestamp }` metadata only.
- **Incident Evidence Handoff Contract:** Prepared `{ source_module: "decode", utility, operation, created_at, description }` in `DecodePage.jsx`, requiring explicit analyst confirmation and remaining inactive until Module 05 (Incident Management) is approved.

---

## 3. Verification Results
- **Unit & Cryptographic Vector Tests (`npm test` / Vitest):** **6 test files passed, 19 tests passed**, including `decodeServices.test.js` (RFC 1321 MD5 vectors, NIST SHA-1/SHA-256 vectors, Base64/URL/Hex/HTML/Unicode round-trips & error checks, JWT unverified warning & malformed checks, AES-256-GCM round-trip, unique IVs, and wrong-key/tampered-ciphertext authentication failures).
- **Production Build (`npm run build`):** `vite build` succeeded (`2222 modules transformed`, built in `7.22s`).
- **Browser Auth-Guard Check (`http://127.0.0.1:5173/decode`):** Redirected unauthenticated access cleanly via `ProtectedRoute` to `http://127.0.0.1:5173/login` with **`0` console errors** and **`0` uncaught page errors**.

---

## 4. Known Limitations & Outstanding Issues
- Browser file hashing enforces a 50 MB memory cap (`MAX_HASH_FILE_BYTES`) to prevent tab crashes on large binary files.
- Authenticated live-session desktop and mobile screenshots of `/decode` were not captured in this automated run because unauthenticated browser checks redirect to `/login`.
