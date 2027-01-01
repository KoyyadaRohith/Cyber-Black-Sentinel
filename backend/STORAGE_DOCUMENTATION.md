# Storage Documentation  Cyber Black Sentinel (V1.0)

- **Private Buckets:** `security-logs` (raw uploaded logs) and `security-reports` (generated & uploaded PDFs).
- **Path Convention:** `<user_id>/<entity_id>/<sanitized_filename>` (enforced in `StorageRepository`).
- **Security Controls:** Path traversal prevention (`sanitize_filename`), allowlisted extensions, `MAX_UPLOAD_MB=25` limit, and ownership prefix verification on download/delete.
