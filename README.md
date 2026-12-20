# Triage · Support desk

Triage is a support desk with optional ML-first triage, confidence-based routing and LLM-assisted human review. The default demo uses local rules. Enable the AI profile for DistilBERT and Qwen3:4B. It accepts a ticket before classification finishes, sends uncertain cases to staff, and records the final decision. Customers can track their own tickets. Agents and administrators can correct predictions and follow a ticket through resolution.

**Project status.** Triage is not deployed. Independent human evaluation has not yet been performed. DistilBERT has five trained categories (Technical Support, Billing & Payments, Account Access & Security, Feature Request and General Inquiry). Shipping & Delivery, Returns & Exchanges and Privacy & Data are defined for staff review but have no training data.

The internal, partly synthetic benchmark uses 1,025 project-authored or generated ticket examples, explicitly licensed by their owner under the MIT licence. Of these, 1,024 have complete text. See the [data card](DATA_CARD.md) for provenance and privacy checks.

[Model card](MODEL_CARD.md) · [Security audit](SECURITY_AUDIT.md) · [Demo script](benchmarks/demo.md) · [Portfolio copy](benchmarks/portfolio.md) · [Interview Q&A](benchmarks/interview.md) · [Hybrid routing checks](benchmarks/hybrid.md)

[Queue](docs/screenshots/after/queue.png) · [Review](docs/screenshots/after/review.png) · [Mobile](docs/screenshots/after/focused.png) · [Analytics](docs/screenshots/after/analytics.png) · [Before the redesign](docs/screenshots/before/)

## Five-category candidate

On 300 held-out tickets from a partly synthetic five-category fixture, DistilBERT achieved 90.33% (86.39%–93.75%) accuracy and 90.28% (86.34%–93.56%) macro F1. Automatic decisions matched 249/264 labels, 94.32% (91.42%–96.99%) accuracy at 88.00% (83.89%–91.88%) coverage. Parentheses show 95% group bootstrap intervals.

The candidate uses a fresh grouped split of previously studied data. Its DistilBERT and automatic accuracy were lower than in the earlier screening. Coverage was higher. Qwen remains a suggestion for the reviewer. The released model and application thresholds are unchanged.

[Full comparison, confusion matrix and cross-validation](benchmarks/five/README.md) · [Frozen IDs and hashes](experiments/five/frozen/manifest.json) · [Reproduction protocol](experiments/five/README.md)

Shipping & Delivery, Returns & Exchanges and Privacy & Data have no training examples. Matching phrases force review even at high confidence. Unrecognised requests can still be misrouted. No eight-category accuracy is claimed.

## Reviewer-assigned tags

Staff can optionally select a subcategory when confirming or correcting a ticket. The queue filters by category and tag. Analytics counts the latest tagged decisions. [Shared taxonomy](web/taxonomy.json) defines 28 choices. The fixture has zero tagged examples in every subcategory. No subcategory model was trained.

Compose runs migration 007 at API startup. For an existing non-Compose database with migrations through 006 applied, run `node scripts/migrate.js --tags-only` before starting this API. `node scripts/tag-counts.js` reports the latest reviewed examples per tag on the configured database. The [rollback](db/rollback/007_subcategories.sql) refuses to discard populated tags. Include an optional valid subcategory in approved feedback exports. Only consider separate future experiments after 50 reviewed examples per tag and a separate held-out evaluation.

## Earlier evaluation · benchmark results

[Generalization report](benchmarks/generalization.md) · The staff desk includes an optional incident priority estimator. Enter all six known measurements under **Estimate incident priority**. No ticket or deadline is changed automatically.

See the [evaluation record](benchmarks/README.md) for class-level results, dataset fingerprint and test limitations.

| Experiment | Result | Evidence |
|---|---|---|
| DistilBERT, five categories | 181/200 correct · 90.50% accuracy · 90.32% macro F1 | [Training run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50312667478) |
| Hybrid automatic decisions | 159/168 correct (94.64%) at 168/195 coverage (86.15%) | [Screened repository tickets](benchmarks/hybrid-screened.json) |
| Suggestions across all screened tickets | 174/195 matched (89.23%), including 15/27 deferred suggestions | [Before human review](benchmarks/hybrid.md) |
| Structured incident priority | 87.16% accuracy across 50,000 records, five folds grouped by company | [Kaggle incident evaluation](benchmarks/generalization.md) |
| TF-IDF nearest centroid on the same holdout | 176/200 correct · 87.72% macro F1 | npm run baseline |
| DistilBERT on the same automatic subset | 159/168 correct (94.64%) at 86.15% coverage | [Paired replay](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332489733) |
| DistilBERT across all screened tickets | 177/195 correct (90.77%) | Same paired replay |
| Submission with 10 virtual users | 100/100 accepted · 44.95 ms p95 | [Locked Docker build](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50459157852/job/155694488676) |
| Burst with 100 virtual users | 100/100 accepted · 163.74 ms submission p95 | Same build, separate burst |
| Mac arm64 burst, 100 virtual users | 100/100 accepted · 65.97 ms submission p95 | Local rules stack at 51d1936, see [verification](#verify-on-a-mac) |
| Duplicate protection | 41 batches replayed without extra rows in PGlite | npm test |

On Linux the reference burst recorded 163.74 ms p95 versus [164.55 ms on the previous benchmark build](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50333277362). The 10-user run was slower at 44.95 ms versus 37.55 ms. Each scenario used 100 synthetic submissions. Runner and hardware differences preclude attributing these changes to code alone. The Mac result is a separate measurement.

The 10-user run lasted 10 seconds. The separate burst used 100 iterations across 100 virtual users. Each ran against Docker Compose on a GitHub runner, using the offline rules path. It timed HTTP acceptance, excluding background inference. The model experiment uses 824 training and 200 held-out examples from a fixture containing generated text. The dataset has 1,025 records. One lacks a description and is excluded. Titles are trimmed, lowercased and hashed into five groups. Group zero is the holdout. Similar templates can appear in both sets. These results do not estimate production accuracy or sustained capacity.

The [noncommercial evaluation](experiments/README.md) covers 18,825 priority-labeled tickets and eight candidate categories. Its models remain offline because of weak minority-class results.

The screened set removes five potential template overlaps from the 200-ticket holdout after training. The 27 deferred cases require independent human decisions before end-to-end accuracy can be reported. The incident model uses structured fields unavailable from text alone.

**AI-assisted review simulation (Claude-suggested labels).** Claude supplied the 27 deferred labels. No human labeled these cases in this simulation. Claude is outside the product. Qwen3:4B is the product’s advisory model. The simulation matched 20/27 deferred references (74.07%) and 179/195 overall (91.79%) after adding 159 automatic matches. DistilBERT alone matched 177/195 (90.77%). The displayed rates differ by 1.02 percentage points, just two tickets out of 195. The results are comparable. This difference provides no statistically meaningful evidence of a gain.

**Limitations.** The screened set has only 195 cases and the review bucket has 27. Claude matched 5/10 General Inquiry cases. Billing & Payments had just one deferred case, which Claude missed. Independent human evaluation remains pending. [Evaluation details](benchmarks/hybrid.md)

## Background inference latency

[Linux Docker job 155798991883](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50492805476/job/155798991883) ran on x86-64 with two OpenMP threads. The classifier used CPU. Ollama reported nonzero VRAM allocation, so the Qwen timings cannot be assumed to represent a CPU-only Mac.

| Timed operation | Calls | Median | p95 |
|---|---:|---:|---:|
| DistilBERT pipeline, all inputs | 48 | 22.60 ms | 39.74 ms |
| Qwen3:4B through Ollama HTTP, deferred inputs only | 24 | 1,962.47 ms | 2,159.42 ms |
| Automatic prediction path | 24 | 20.82 ms | 38.14 ms |
| Review prediction path including both models | 24 | 1,992.86 ms | 2,190.20 ms |

A [repeat on the review candidate](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50493508551/job/155801144893) was slower with the same sample counts. DistilBERT took 24.99 ms median and 43.04 ms p95. Qwen HTTP took 2,340.55 ms median and 2,549.09 ms p95. The direct and review prediction paths measured 23.43/41.85 ms and 2,371.63/2,575.18 ms median/p95 respectively. These short runs cannot establish a sustained performance trend.

The [timer](checks/inference.py) runs the actual prediction function in a separate ML container process. One warm-up pass precedes three sequential passes over [16 synthetic scenarios](ml/hybrid_check.py). Samples are repeated calls. DistilBERT runs on every input, including those later deferred. The automatic path uses only the direct subset. Percentiles use nearest rank. The Qwen timer includes HTTP and model generation. These measurements exclude queue wait, the worker-to-ML network hop, persistence and customer updates. They cannot be added to the k6 percentiles to estimate end-to-end latency.

Run `TIME_INFERENCE=1 sh scripts/verify-ai.sh` with the [integration prerequisites](#local-verification) or `sh scripts/time-inference.sh PROJECT` for a running isolated project. On the MacBook Air M4, Docker runs Qwen on CPU. The Mac functional test did not measure inference.

## Repository guide

| Directory | Responsibility |
|---|---|
| web | React customer and staff views |
| auth, routes, controllers, services | Sessions, authorization, jobs, request handling and routing |
| db | PostgreSQL schema and migrations |
| ml, experiments/kaggle | Inference and separate offline evaluations |
| test, checks, ops | Unit and integration tests, browser flows, k6 and monitoring |
| scripts, benchmarks, docs | Reproduction commands, measurements and screenshots |
| deploy/aws | Inactive infrastructure templates |

## Start the demo

Use Docker with Compose v2. Run from a fresh checkout. This creates a private configuration only if one does not exist.

```sh
sh scripts/demo.sh
```

Open [Triage](http://127.0.0.1:3000) and [Swagger UI](http://127.0.0.1:3000/docs/). The default configuration needs no AI key. Use synthetic tickets only. Docker initializes an empty volume automatically. **Never run db/schema.sql against an existing database. It drops the tickets table.** Back up existing data and run `docker compose exec api node scripts/migrate.js` for additive migrations. Keep the database password stable across restarts.

### Using the workspace

- **Queue** — Focus a ticket and use ↑ or ↓ to move, Enter to expand and Escape to close. SLA time uses the creation date and current urgency. The decision panel shows documented defaults because runtime thresholds are absent from the ticket response.
- **Review** — Check the original message and edit the proposed category or urgency. Within the form, Alt+C focuses category and Alt+Enter confirms. Undo or Alt+Z cancels during the five-second delay. Keep the page open until the save is confirmed. The server checks the ticket version.
- **Analytics** — Counts reflect current ticket states across accessible pages. A staff decision replaces the previous route. The confidence distribution excludes unavailable scores and completed reviews. SLA escalation counts reflect recorded flags. A paginated read can span updates.
- **Demo** — Open [the labelled workspace](http://127.0.0.1:3000/?demo=synthetic) only on an isolated synthetic stack. The query parameter adds a visible label. It does not change the data source.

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

- **Acceptance.** Single submissions return 202 after the database insert. The dispatcher polls pending IDs every 500 ms. BullMQ receives ticket IDs. Redis also caches desk reports. Deterministic job IDs and conditional database writes limit duplicates. The model may still be invoked twice after a crash.
- **Recovery.** The worker runs four jobs concurrently and retries thrown failures with exponential backoff. On the third prediction failure the worker attempts to flag the ticket for manual review. BullMQ releases failed job IDs so the dispatcher can enqueue any still-pending ticket after database recovery. Staff review is available even during a provider outage.
- **Single-ticket retries.** Apply migration 006 before updating an existing server. The dashboard keeps one UUID per unchanged draft while the page stays open. Retry POST /api/tickets with the same Idempotency-Key to recover the current ticket (200) after an uncertain submission (202). Reusing the key with different trimmed text returns 409. Keys are scoped to each customer for the lifetime of the ticket. Omitting the key always creates a new ticket.
- **Bulk import.** Staff can submit up to 25 tickets per request with an Idempotency-Key. The synchronous bulk path uses the original rules or optional Gemini classifier. A single PostgreSQL statement claims the key and persists the batch. An identical replay returns 200, conflicting content returns 409. Keys are global.
- **Access.** bcrypt protects passwords. Access tokens expire after 15 minutes. Single-use refresh tokens rotate within a seven-day session. The web client keeps tokens in memory. Reloading requires sign-in. Role checks are server-side.
- **Operations.** SLA targets are 4, 24 and 72 hours for high, medium and low. The worker flags overdue cases every minute. Dashboard search spans all authorized tickets. Cursor navigation shows 20 results per page. Staff totals span the full desk, independent of search. Expand Agent activity to inspect review and status changes. Staff reports cover all rows and may be cached for 10 seconds. Socket.IO sends change notices. Clients refetch authorized data and poll every 30 seconds.
- **User interface.** React, TypeScript, Tailwind and shadcn styles with Chart.js. The current views use native form controls. API documentation covers core routes.

## Enable local AI

Download the [verified release](https://github.com/sahilsharma6162/triage-ticketing-system/releases/tag/distilbert-v1) with the helper below. It checks the archive digest and compares all extracted files. Use a fresh models directory for this version. See [model provenance](MODEL_CARD.md).

```sh
sh scripts/fetch-model.sh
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
sh scripts/fetch-model.sh
python ml/audit.py
HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 python ml/replay.py models/distilbert-five-labels.zip
```

Use Node 22 and Python 3.11. Training uses three epochs with a fixed seed and saves metrics.json next to the weights. Exact results may vary by hardware. Review feedback is kept in PostgreSQL. It is excluded from training until reviewed for quality and privacy. Keep evaluation fixtures separate from production data.

### Additional measurements

For the CPU replay, first prepare the verified model as described above. For paired scoring, run an Ollama server on loopback with qwen3:4b loaded. Use a fresh checkout so private-feedback outputs are never overwritten.

```sh
MODEL_DIR="$PWD/models" OLLAMA_URL=http://127.0.0.1:11434 PYTHONPATH=ml OMP_NUM_THREADS=2 python experiments/kaggle/hybrid_holdout.py
python ml/blind_review.py
python ml/paired.py private-feedback/predictions.json private-feedback/reviews.json
```

Only the independent reviewer should run the second command, using a copy with blind.json and no predictions. The last command requires the completed review file. The paired report also scores a fresh DistilBERT prediction on each automatically routed case.

For the frozen December review form, score the exported decisions directly with `python3 benchmarks/score_review.py private-feedback/reviews.json`. This uses the 27 IDs from [frozen verification](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332755915/job/155264493182) and the 159 correct automatic decisions from the paired run. It rejects missing, duplicate and unknown responses. Keep the answer key away from the reviewer.

Run the public Kaggle evaluation in a separate Python 3.11 environment from the repository root. It downloads versioned archives and checks their digests.

```sh
pip install scikit-learn==1.7.2
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 python experiments/kaggle/generalize.py
```

For submission latency use an isolated Linux host with a fresh demo stack and synthetic data. Each run creates records. Wait for /ready. Both runs use one shared test account per run. Read http_req_duration{phase:submit} in the k6 output.

```sh
docker run --rm --network host -i grafana/k6:latest run - < ops/load.js
docker run --rm --network host -e BURST=1 -i grafana/k6:latest run - < ops/load.js
```

## Verify on a Mac

From a clean feature-branch clone with Docker Desktop running, Node 22, Python 3 and port 3000 free, run `sh scripts/verify-mac.sh`. The script starts a separate Compose project, installs the existing test tools, runs Node, Pytest, Jest with Supertest, the k6 burst and Playwright, and leaves the volumes intact. The 100 synthetic requests populate the pagination fixture. Save the burst exit code even if the browser checks pass. On 19 December the arm64 Mac run at 51d1936 passed 15 Node tests, 7 ML tests, 4 dataset checks, 6 Jest/Supertest tests, the Playwright workflow and the burst. Mac k6 used the API container network namespace and one login. The later seed response fix and chart wrapping passed in Linux CI at 5b3ed8d. Stop the verification stack using the project-specific command printed at completion before starting the recording stack.

## Verification and deployment

GitHub Actions exercises PostgreSQL 16, Redis, session rotation, queue failure recovery, Jest and Supertest, web compilation, FastAPI, Compose, k6 and a browser workflow. The training and inference workflows target the feature branch separately. Inference and screened evaluation download the pinned release. A separate approval is required before publishing any new checkpoint.

[Private AWS deployment files](deploy/aws/README.md) are provided for review. No cloud deployment is enabled. Before public use, add TLS, restrict diagnostics, review privacy and data retention, configure backups, calibrate on independent labels and validate capacity. The current system is a single-organization demo.

## Local verification

On 19 December 2026, a Docker Desktop run on a MacBook Air M4 passed both synthetic workflow probes. DistilBERT routed “Extra charge” automatically. “Late parcel” went to staff with a Qwen3:4B suggestion. Undo left no review row. The correction survived refresh, reached PostgreSQL and appeared in the customer session. Prometheus scraped the API and Grafana responded. This verifies integration, not classification accuracy.

Repeat from the repository root with Docker Compose 2.24.4 or later, Node 22, Python 3, curl, unzip, shasum and OpenSSL. Use free loopback ports 3100 and 3101 and allow space for the public model downloads.

```sh
npm install --prefix checks --no-save playwright
checks/node_modules/.bin/playwright install chromium
sh scripts/verify-ai.sh
```

The script creates an isolated project with temporary configuration. Keep its printed project name to repeat the timing check or stop its containers. Do not share raw logs or local configuration. The separate rules-only Mac submission benchmark is documented above.
