# Triage interview guide

## What did you build?

I built a ticket desk where a customer can submit a request and track it while a worker determines the category. The optional AI profile uses ML-first triage with confidence-based routing and LLM-assisted human review. The default Docker demo uses local rules. I can show which provider handled each ticket.

## Why use PostgreSQL and Redis together?

PostgreSQL owns the ticket and its workflow history. Express returns 202 after the insert. The dispatcher checks up to 100 pending IDs every 500 ms and adds jobs to BullMQ. Redis holds the job IDs and short-lived report cache. A crash between insertion and dispatch leaves a pending row that can be found again. Polling adds a delay and database reads.

## What happens if a customer retries?

A unique database index protects a customer-scoped key. The same trimmed content returns the current ticket with 200. Changed text with the same key returns 409. The dashboard keeps the key in memory while the draft stays unchanged. A page reload loses that key. Requests without keys can create duplicates.

## Can the worker classify a ticket twice?

Yes. A crash after inference can cause another call. Deterministic job IDs reduce duplicates. The database update only succeeds while the ticket is pending. The worker runs four jobs concurrently with three attempts and exponential backoff. On the last prediction failure it tries to route to manual review. If PostgreSQL cannot accept the update, removing the failed job ID allows the dispatcher to retry after recovery. An extended outage can therefore exceed three total calls.

## Why DistilBERT first? Why keep Qwen?

DistilBERT predicts five trained categories. A high score with no review hint can route directly. Qwen3:4B can suggest three additional categories, shipping, returns and privacy. A staff member must confirm or change its suggestion. On the 27 deferred examples DistilBERT matched 18 labels and Qwen matched 15. I keep the LLM advisory because this experiment showed no overall accuracy gain. I'd test whether it saves agents time using blinded, randomized review sessions.

## Where do the thresholds come from?

The ML service defaults to 0.90. Shipping, returns and privacy phrases can override high scores. The Node router independently checks a default 0.70 cutoff and blocks manual and Qwen providers. A zero on those providers signals review. It carries no probability information. The rules-only path uses heuristic scores.

These thresholds are provisional. A softmax score does not establish a calibrated probability. I would reserve a group-disjoint validation split, inspect reliability by class, fit temperature scaling there and choose a threshold based on mistakes versus reviewer workload. Then I would evaluate once on a separate test set.

## What does your accuracy claim cover?

The partly synthetic repository fixture had 1,024 complete tickets. Training used 824. On the 200-ticket title-hash holdout DistilBERT achieved 90.50% accuracy and 90.32% macro F1. The same split gave TF-IDF 176 correct versus 181 for DistilBERT. Macro F1 weights categories equally.

Screening for template overlap after training excluded five cases. Of 195 remaining, 168 were automatically routed. The automatic subset achieved 94.64% accuracy at 86.15% coverage, with nine errors. DistilBERT alone gave the same answers on that subset. Across all 195, DistilBERT achieved 90.77% and hybrid suggestions achieved 89.23%. Independent human decisions are required for a final workflow score. Post-hoc screening and generated text limit generalization.

## How does priority work?

Ticket urgency uses rules. A separate staff tool takes six measured incident attributes. Logistic regression achieved 87.16% accuracy across 50,000 Kaggle incidents with companies held out across five folds. It provides advice without changing the ticket. High, medium and low SLA deadlines are 4, 24 and 72 hours from creation. A worker checks for overdue open cases every minute.

## How are access and concurrent edits controlled?

Passwords use bcrypt cost 12. HS256 access tokens expire in 15 minutes. Requests check the database session and current role. Rotating refresh tokens are stored as hashes with a seven-day session deadline. Customers see their own rows. Agents can claim unassigned work and administrators can assign agents. Versioned writes reject stale changes with 409. Staff corrections record the old and new categories in the same SQL operation.

Socket.IO authenticates the session and signals changes to the relevant rooms. The dashboard refetches authorized data and polls every 30 seconds as a fallback. IP limits are process-local. A public rollout would need a deliberate proxy, TLS and rate-limiting design.

## How did you measure latency?

The k6 burst uses 100 virtual users and 100 total synthetic submissions under one login. The reference runs accepted 100/100 requests each. Submission p95 was 163.74 ms on Linux CI and 65.97 ms on the MacBook Air M4. The runners and builds differed. It measures HTTP acceptance before queue processing. A single short burst cannot establish sustained throughput. I would measure queue age, arrival-to-decision latency, retry counts and the effect of a slow inference provider during a longer test.

## What would you fix next?

Collect independently labeled tickets for the three extra categories and track reviewer disagreement. Compare time to resolution and override rates with and without LLM suggestions. Monitor per-category error rates, especially security requests. Test recovery under prolonged Redis and database outages. The AWS template has only been linted. I have no live deployment or production traffic to claim.

## Show the evidence

- [Request insertion](../services/submission.js), [worker](../auth/jobs.js), [routing](../services/router.js) and [review transaction](../services/review.js)
- [Inference](../ml/api.py), [paired results](hybrid.md), [priority evaluation](generalization.md) and [model provenance](../MODEL_CARD.md)
- [Authentication](../auth/index.js), [HTTP tests](../checks/http.spec.js), [browser flow](../checks/browser.cjs) and [load generator](../ops/load.js)
