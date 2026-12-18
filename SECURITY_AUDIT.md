# Security audit · 18 December 2026 · in progress

## Local findings

- The API already checked HS256, 15-minute access expiry, hashed rotating refresh tokens with a fixed seven-day database expiry and live session lookup. Passwords use bcrypt cost 12 with a 72-byte ceiling. Reject NUL in email addresses and malformed refresh tokens before database work.
- Previously the JSON parser ran before the authentication limiter. Moved it after the controls and capped uncompressed JSON at 128 KiB. Existing 30 auth requests per minute per IP remain. Added 600 API requests per minute per IP. Counters are process-local. Revisit shared counters and trusted proxy topology before scaling.
- Added CSP, Permissions-Policy, an exact API origin allowlist and Socket.IO handshake checks. ALLOWED_ORIGINS defaults to the two local port 3000 origins. Clients without Origin still need normal authentication. The API remains HTTP on loopback. Configure TLS before any public access.
- Rendered all Compose profiles with dummy values. Only API and Grafana publish loopback ports. PostgreSQL, Redis, Ollama and FastAPI publish none. Containers on the shared network can still connect.
- Added local origin tests and integration cases covering cross-role requests, CORS and invalid bodies. Local unit tests passed. CI integration results pending.

## Verification still required

Full-history Gitleaks on a complete remote checkout, dependency scans for all Node projects and Python environments, live rate-limit checks and CI. Local Git history does not include the remote feature commits. No clearance for deployment.
