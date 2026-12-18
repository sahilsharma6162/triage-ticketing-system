# Relay · Smart Ticket Triage & Dashboard

Relay is a support desk for customer requests. It accepts a ticket before classification finishes, sends uncertain cases to staff, and records the final decision. Customers can track their own tickets. Agents and administrators can correct predictions and follow a ticket through resolution.

[Live demo and interview guide](benchmarks/demo.md) · [Hybrid routing checks](benchmarks/hybrid.md)

## Benchmark results

[Generalization report](benchmarks/generalization.md) · The staff desk includes an optional incident priority estimator. Enter all six known measurements under **Estimate incident priority**. No ticket or deadline is changed automatically.

See the [evaluation record](benchmarks/README.md) for class-level results, dataset fingerprint and test limitations.

| Experiment | Result | Evidence |
|---|---|---|
| DistilBERT, five categories | 181/200 correct · 90.32% macro F1 | [Training run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50312667478) |
| TF-IDF nearest centroid on the same holdout | 176/200 correct · 87.72% macro F1 | npm run baseline |
| Submission latency with 10 virtual users | 100/100 accepted · 64.03 ms p95 | [k6 run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50313240275/job/155196617263) |
| Burst with 100 virtual users | 100/100 accepted · 147.14 ms submission p95 | [Combined run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50314808930/job/155202011664) |
| Duplicate protection | 41 batches replayed without extra rows in PGlite | npm test |

The 10-second load test ran against Docker Compose on a GitHub runner, using the offline rules path. It timed HTTP acceptance, excluding background inference. The model experiment uses 824 training and 200 held-out examples from a fixture containing generated text. The dataset has 1,025 records. One lacks a description and is excluded. Titles are trimmed, lowercased and hashed into five groups. Group zero is the holdout. Similar templates can appear in both sets. These results do not estimate production accuracy or sustained capacity.

The [noncommercial evaluation](experiments/README.md) covers 18,825 priority-labeled tickets and eight candidate categories. Its models remain offline because of weak minority-class results.

## Start the demo

Use Docker with Compose v2. Run from a fresh checkout. This creates a private configuration only if one does not exist.

```sh
if [ ! -e .env ]; then
  (umask 077
   for key in JWT_SECRET DB_PASSWORD GRAFANA_PASSWORD; do
     printf '%s=%s\n' "$key" "$(openssl rand -hex 32)"
   done > .env)
fi
docker compose up --build -d
```

Open [Relay](http://127.0.0.1:3000) and [Swagger UI](http://127.0.0.1:3000/docs/). The default configuration needs no AI key. Use synthetic tickets only. Docker initializes an empty volume automatically. **Never run db/schema.sql against an existing database. It drops the tickets table.** Back up existing data and run `docker compose exec api node scripts/migrate.js` for additive migrations. Keep the database password stable across restarts.

### Three-minute demo

1. Register a customer and submit a ticket about a duplicate invoice. Notice the pending state and subsequent routing decision.
2. In a second browser profile, register another account with the email agent@example.org. From the project directory run `docker compose exec api node scripts/create-staff.js agent@example.org agent`. Sign out and sign back in. Registration alone never grants staff privileges.
3. Open Review classification, confirm a category, choose urgency, and submit. Change the status to in_progress. Watch the customer tab update. Agents may claim unassigned work. Admins assign by agent ID.
4. Set the ticket to resolved and then closed. Staff can inspect the event log at GET /api/tickets/{id}/history with a bearer token. Change a stale ticket version to demonstrate a 409 conflict.
5. To see metrics, run `docker compose --profile monitoring up -d` and open [Grafana](http://127.0.0.1:3001). Use admin and the generated GRAFANA_PASSWORD. Look for Relay operations. Prometheus scrapes port 9464 inside Compose. The public API does not expose metrics. Native development binds metrics to loopback by default. Stop services with `docker compose --profile monitoring --profile ai down`. Named volumes persist.

## Request flow

```mermaid
flowchart TD
  UI[React desk] --> API[Express API]
  API --> DB[(PostgreSQL)]
  DB -->|pending IDs| Dispatcher
  Dispatcher --> Q[Redis and BullMQ]
  Q --> Worker
  Worker --> ML[FastAPI and DistilBERT]
  ML -->|uncertain| LLM[Ollama and Qwen]
  LLM --> ML
  ML --> Worker
  Worker --> DB
  DB -->|change notice| Socket[Socket.IO]
  Socket --> UI
```

- **Acceptance.** Single submissions return 202 after the database insert. The dispatcher polls pending IDs every 500 ms. Redis receives IDs only. Deterministic job IDs and conditional database writes limit duplicates. The model may still be invoked twice after a crash.
- **Recovery.** The worker runs four jobs concurrently and retries thrown failures with exponential backoff. A third failure flags the ticket for manual review. BullMQ releases failed job IDs so the dispatcher can enqueue any still-pending ticket after database recovery. Staff review is available even during a provider outage.
- **Single-ticket retries.** Apply migration 006 before updating an existing server. The dashboard keeps one UUID per unchanged draft while the page stays open. Retry POST /api/tickets with the same Idempotency-Key to recover the current ticket (200) after an uncertain submission (202). Reusing the key with different trimmed text returns 409. Keys are scoped to each customer for the lifetime of the ticket. Omitting the key always creates a new ticket.
- **Bulk import.** Staff can submit up to 25 tickets per request with an Idempotency-Key. The synchronous bulk path uses the original rules or optional Gemini classifier. A single PostgreSQL statement claims the key and persists the batch. An identical replay returns 200, conflicting content returns 409. Keys are global.
- **Access.** bcrypt protects passwords. Access tokens expire after 15 minutes. Single-use refresh tokens rotate within a seven-day session. The web client keeps tokens in memory. Reloading requires sign-in. Role checks are server-side.
- **Operations.** SLA targets are 4, 24 and 72 hours for high, medium and low. The worker flags overdue cases every minute. Dashboard search spans all authorized tickets. Cursor navigation shows 20 results per page. Staff totals span the full desk, independent of search. Expand Agent activity to inspect review and status changes. Staff reports cover all rows and may be cached for 10 seconds. Socket.IO sends change notices. Clients refetch authorized data and poll every 30 seconds.
- **User interface.** React, TypeScript, Tailwind and shadcn styles with Chart.js. The current views use native form controls. API documentation covers core routes.

## Enable local AI

Unpack the [temporary model artifact](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50312667478/artifacts/17232878213) directly into models/ so models/config.json exists. The artifact is retained for seven days. Rebuild from the fixture after expiry.

```sh
docker compose --profile ai build ml
docker compose --profile ai up -d ollama
docker compose exec ollama ollama pull qwen3:4b
AI_URL=http://ml:8000 docker compose --profile ai up -d
```

Set AI_URL in the private .env for subsequent starts. The optional profile downloads model weights and requires additional memory. The worker sends text to FastAPI. DistilBERT proposes one of five trained labels. Predictions below 0.90 go to Qwen when configured. Shipping, returns and privacy phrases in ml/review_rules.json also bypass automatic classification even when DistilBERT is confident. The rules are conservative hints and may miss paraphrases. On the offline and bulk paths matching requests go directly to review. Qwen can suggest eight categories, including Shipping & Delivery, Returns & Exchanges and Privacy & Data. Qwen suggestions require human review. The numeric zero is a routing sentinel, not a probability. Urgency is rule-based. The threshold is provisional. The default demo uses rules without FastAPI. Setting GEMINI_API_KEY enables an external provider for the legacy path and sends ticket text to it.

### Reproduce the experiments

```sh
npm ci
npm test
npm run baseline
python3 -m venv .venv
. .venv/bin/activate
pip install torch -r ml/requirements.txt pytest
python -m pytest -q ml
python ml/train.py data/test-tickets.json models
```

Use Node 22 and Python 3.11. Training uses three epochs with a fixed seed and saves metrics.json next to the weights. Exact results may vary by hardware. Review feedback is kept in PostgreSQL. It is excluded from training until reviewed for quality and privacy. Keep evaluation fixtures separate from production data.

## Verification and deployment

GitHub Actions exercises PostgreSQL 16, Redis, session rotation, queue failure recovery, Jest and Supertest, web compilation, FastAPI, Compose, k6 and a browser workflow. The training and inference workflows target the feature branch separately. The historical inference check references a temporary artifact. Update that reference when reproducing it.

[Private AWS deployment files](deploy/aws/README.md) are provided for review. No cloud deployment is enabled. Before public use, add TLS, restrict diagnostics, review privacy and data retention, configure backups, calibrate on independent labels and validate capacity. The current system is a single-organization demo.
