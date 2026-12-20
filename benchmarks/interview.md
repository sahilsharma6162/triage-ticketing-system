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

DistilBERT predicts five trained categories. A high score with no review hint can route directly. Qwen3:4B can suggest three additional categories, shipping, returns and privacy. A staff member must confirm or change its suggestion. In the earlier evaluation, on the 27 deferred examples DistilBERT matched 18 labels and Qwen matched 15. The direction reversed on the new sample. Neither experiment measures human performance. I'd test whether it saves agents time using blinded, randomized review sessions.

## Where do the thresholds come from?

The ML service defaults to 0.90. Shipping, returns and privacy phrases can override high scores. The Node router independently checks a default 0.70 cutoff and blocks manual and Qwen providers. A zero on those providers signals review. It carries no probability information. The rules-only path uses heuristic scores.

The defaults remain provisional. The new candidate selected the best epoch by validation macro F1, then maximized coverage while requiring at least 30 automatic cases and 95% observed validation accuracy. The 100 validation tickets selected 0.70 after review rules. Validation ECE was 0.0374, but calibration in sparse bins is uncertain. The automatic test result fell below the validation target.

## How did the new evaluation change your conclusion?

On 300 held-out tickets from a partly synthetic five-category fixture, DistilBERT achieved 90.33% (86.39%–93.75%) accuracy and 90.28% (86.34%–93.56%) macro F1. Automatic decisions matched 249/264 labels, 94.32% (91.42%–96.99%) accuracy at 88.00% (83.89%–91.88%) coverage. Parentheses show 95% group bootstrap intervals.

On the same 36 deferred tickets, Qwen matched 26 (72.22% (55.00%–86.84%)) and DistilBERT matched 22 (61.11% (43.33%–79.17%)). The combination across all 300 matched 275 (91.67% (88.16%–94.75%)). These are 95% bootstrap intervals. I would keep the human decision because the comparison reversed across samples and the review bucket is small. I would next audit confusion between Technical Support and Account Access on fresh data. Shipping, returns and privacy have zero training cases, so unmatched phrasing can still slip past the review rules. [Full results](five/README.md).

## What does your accuracy claim cover?

The partly synthetic repository fixture had 1,024 complete tickets. Training used 824. On the 200-ticket title-hash holdout DistilBERT achieved 90.50% accuracy and 90.32% macro F1. The same split gave TF-IDF 176 correct versus 181 for DistilBERT. Macro F1 weights categories equally.

Screening for template overlap after training excluded five cases. Of 195 remaining, 168 were automatically routed. The automatic subset achieved 94.64% accuracy at 86.15% coverage, with nine errors. DistilBERT alone gave the same answers on that subset. Across all 195, DistilBERT achieved 90.77% and hybrid suggestions achieved 89.23%. Independent human decisions are required for a final workflow score. Post-hoc screening and generated text limit generalization.

**AI-assisted review simulation (Claude-suggested labels).** Claude supplied the 27 deferred labels. No human labeled these cases in this simulation. Claude is outside the product. Qwen3:4B is the product’s advisory model. The simulation matched 20/27 deferred references (74.07%) and 179/195 overall (91.79%) after adding 159 automatic matches. DistilBERT alone matched 177/195 (90.77%). The displayed rates differ by 1.02 percentage points, just two tickets out of 195. The results are comparable. This difference provides no statistically meaningful evidence of a gain.

## How does priority work?

Ticket urgency uses rules. A separate staff tool takes six measured incident attributes. Logistic regression achieved 87.16% accuracy across 50,000 Kaggle incidents with companies held out across five folds. It provides advice without changing the ticket. High, medium and low SLA deadlines are 4, 24 and 72 hours from creation. A worker checks for overdue open cases every minute.

## How are access and concurrent edits controlled?

Passwords use bcrypt cost 12. HS256 access tokens expire in 15 minutes. Requests check the database session and current role. Rotating refresh tokens are stored as hashes with a seven-day session deadline. Customers see their own rows. Agents can claim unassigned work and administrators can assign agents. Versioned writes reject stale changes with 409. Staff corrections record the old and new categories in the same SQL operation.

Socket.IO authenticates the session and signals changes to the relevant rooms. The dashboard refetches authorized data and polls every 30 seconds as a fallback. IP limits are process-local. A public rollout would need a deliberate proxy, TLS and rate-limiting design.

## How did you measure latency?

The k6 burst uses 100 virtual users and 100 total synthetic submissions under one login. The reference runs accepted 100/100 requests each. Submission p95 was 163.74 ms on Linux CI and 65.97 ms on the MacBook Air M4. The runners and builds differed. It measures HTTP acceptance before queue processing. A single short burst cannot establish sustained throughput. I would measure queue age, arrival-to-decision latency, retry counts and the effect of a slow inference provider during a longer test.

## How much time did classification take?

I timed the DistilBERT pipeline on 48 calls in Linux Docker. Median latency was 22.60 ms and p95 was 39.74 ms. The 24 deferred calls to Qwen3:4B through Ollama took 1,962.47 ms median and 2,159.42 ms p95. The complete prediction function for those 24 cases took 1,992.86 ms median and 2,190.20 ms p95. The automatic subset of 24 took 20.82 ms median and 38.14 ms p95.

I also repeated the measurement on the review candidate. DistilBERT took 24.99 ms median and 43.04 ms p95 across 48 calls. Qwen HTTP took 2,340.55 ms median and 2,549.09 ms p95 across 24. Both were slower, so I report the run and environment alongside the numbers.

These were three warm repetitions of 16 synthetic scenarios. I excluded queue and database time. The x86-64 runner reported nonzero Ollama VRAM. I would benchmark the Mac Docker CPU path separately. The 65.97 ms Mac figure measures submission only. [Method and reproduction](../README.md#background-inference-latency).

## What would you fix next?

Collect independently labeled tickets for the three extra categories and track reviewer disagreement. Compare time to resolution and override rates with and without LLM suggestions. Monitor per-category error rates, especially security requests. Test recovery under prolonged Redis and database outages. The AWS template has only been linted. I have no live deployment or production traffic to claim.

## Show the evidence

- [Request insertion](../services/submission.js), [worker](../auth/jobs.js), [routing](../services/router.js) and [review transaction](../services/review.js)
- [Inference](../ml/api.py), [paired results](hybrid.md), [priority evaluation](generalization.md) and [model provenance](../MODEL_CARD.md)
- [Authentication](../auth/index.js), [HTTP tests](../checks/http.spec.js), [browser flow](../checks/browser.cjs) and [load generator](../ops/load.js)

## Mock interview

### 1. Can a ticket disappear if Redis is down when the customer submits it?

The API writes a pending row to PostgreSQL first. If the queue is unavailable, the dispatcher can discover the row again. I would alert on the age of the oldest pending ticket because a successful HTTP response alone cannot reveal a stalled worker.

### 2. What prevents two agents from correcting the same version?

The review query locks an eligible row and checks its version and assignment. It updates the category and writes the review in one SQL statement. The second stale request receives 409. The agent must reload and check the new state before trying again.

### 3. Why does the service have two confidence thresholds?

The model service applies a default 0.90 gate and checks for out-of-scope phrases. The Node router also serves other providers and applies its own 0.70 default. Its explicit provider check keeps Qwen suggestions in review. Lowering the router threshold alone cannot promote a Qwen suggestion.

### 4. How would you choose a threshold without leaking test information?

I would split by related ticket templates, keep a group-disjoint validation set and reserve a separate final test set. On validation I would plot error among accepted tickets against coverage, inspect calibration by class and agree on the cost of an incorrect route versus extra review. The current defaults are provisional.

### 5. Did the LLM beat the classifier?

No. Across 195 screened tickets, DistilBERT matched 177 labels (90.77%) and the hybrid suggestions matched 174 (89.23%). The difference came from the 27 deferred tickets. I would test whether showing suggestions helps people work faster without increasing mistakes.

### 6. Why can’t you report the final accuracy of the system?

We know that 159 of 168 automatic decisions matched the labels. We still need independent decisions for the remaining 27. The workflow score would be the sum of correct automatic and human decisions divided by 195. Agreement between reviewers would be a separate measure.

### 7. What if the customer retries after a network timeout?

With the same customer, idempotency key and normalized text, the API can return the existing ticket. A different payload with the same key conflicts. The browser keeps the key in memory, so after a reload it may send a new key. I would address that limitation before claiming durable client retry protection.

### 8. Can a customer see another customer’s ticket by listening to live events?

The server checks the socket session and sends change notifications to relevant rooms. The client fetches the ticket through the authorized API. The HTTP suite checks customer isolation. I would also test revocation with several simultaneous devices before expanding authentication options.

### 9. Why does the burst test finish quickly when Qwen takes longer?

k6 times the ticket submission through the HTTP acknowledgment. Inference happens after acceptance. The burst shares a login and uses the rules profile. To measure the full experience I would correlate the creation, worker start, prediction, database update and browser refresh for each ticket during sustained mixed traffic.

### 10. What failure did your integration test actually catch?

After Undo, a second save persisted the original suggestion instead of the agent’s correction. I keyed the draft by ticket and version. The test now checks the selected category after Undo and refresh, verifies zero rows after cancellation, then checks the saved correction and the customer update. The standard browser test also checks urgency.
