# Security audit · 18 December 2026 · in progress

## Local findings

- The API already checked HS256, 15-minute access expiry, hashed rotating refresh tokens with a fixed seven-day database expiry and live session lookup. Passwords use bcrypt cost 12 with a 72-byte ceiling. Reject NUL in email addresses and malformed refresh tokens before database work.
- Previously the JSON parser ran before the authentication limiter. Moved it after the controls and capped uncompressed JSON at 128 KiB. Existing 30 auth requests per minute per IP remain. Added 600 API requests per minute per IP. Counters are process-local. Revisit shared counters and trusted proxy topology before scaling.
- Added CSP, Permissions-Policy, an exact API origin allowlist and Socket.IO handshake checks. ALLOWED_ORIGINS defaults to the two local port 3000 origins. Clients without Origin still need normal authentication. The API remains HTTP on loopback. Configure TLS before any public access.
- Rendered all Compose profiles with dummy values. Only API and Grafana publish loopback ports. PostgreSQL, Redis, Ollama and FastAPI publish none. Containers on the shared network can still connect.
- Added local origin tests and integration cases covering cross-role requests, CORS and invalid bodies. Local unit tests passed. CI integration results pending.

## Verification still required

Full-history Gitleaks on a complete remote checkout, dependency scans for all Node projects and Python environments, live rate-limit checks and CI. Local Git history does not include the remote feature commits. No clearance for deployment.

## First CI pass

[Audit](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50331740594) checked all fetched Git refs with Gitleaks in redacted mode and validated the CloudFormation template using cfn-lint. Both passed. No secret values are recorded here. Scans cannot prove the absence of credentials outside Git or in unreachable history.

- npm audit flagged body-parser, proxy-addr and qs in the root lock. Auth pulled a vulnerable semver through BullMQ. Jest tooling depended on glob and minimatch. The web dependency audit was clean. [Lock refresh](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332133256) updated the root lock and generated separate auth, web and checks locks with npm lifecycle scripts disabled. Every lock passed npm audit before commit.
- PyPI did not recognize the +cpu version suffix. The audit compares the CPU package against upstream torch's public release number. CPU build-specific patches are outside this check. The second audit flagged Transformers 4.57.6, prompting migration to v5 and a new replay.
- [Integration CI](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50331445043) passed API, role denials, authentication throttling and Playwright dashboard checks. The first assertion had hit Express's 404 fallback on an unbuilt frontend. Tests now cover a live API route and the built root page separately.

## Reproduction

Use a full clone with all branches and tags fetched. Run the commands in [.github/workflows/audit.yml](.github/workflows/audit.yml) from a disposable checkout. The job uses read-only repository permissions. It runs Gitleaks with all refs and redaction, npm audit separately in each locked package, strict pip-audit on a fresh ML environment, ruby scripts/check-stack.rb and cfn-lint deploy/aws/stack.yaml. No resources are provisioned.
