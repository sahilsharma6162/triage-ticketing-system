# Triage progress · 19 December 2026

## Pre-merge source and privacy check · 20 December 2026

Full Gitleaks job 155916052156 at 630d419 verified both branch refs including 613a48f. A non-shallow all-ref scan covered 91 commits. No leaks in history or directory. Ran git log --oneline -- data/test-tickets.json and compared the three fixture revisions. Owner confirmed authorship or generation, fictional contact references and an explicit MIT grant for this fixture. See DATA_CARD.md. Report titles replaced with scenario IDs, and inquiry row headings limited to IDs. Run python3 checks/data_card.py and python3 checks/claims.py. No raw fixture changes. Next repeat CI and full-history checks on updated heads. No release, merge or deployment at this checkpoint.

## 19 December · Placement checklist

Last tested code commit 5b3ed8de09c0b489b73ae3f504417ecb33735652. Run `git log -1 --oneline` for the latest documentation checkpoint. Only independent human decisions remain in scope. No AWS activity. Next collect one or two independent exports using the offline form and run the scorer below. Before recording stop the separate verification project to free port 3000.

Resume base 2cb63f31e1a156bdf9beafa9051d86cb58fbc97f. The previous local copy was on feature/reliable-ingestion. Continued from a clean single-branch clone in relay19. The older entries below are historical.

- [ ] 1. Independent human evaluation. Form ready, 27 distinct IDs and only text fields plus ID. No human files received.
- [x] 2. Separate the prior AI comparison and add per-class review recall and optional reviewer agreement.
- [x] 3. Dashboard polish and browser checks
- [x] 4. Local Mac stack verification
- [x] 5. Demo seed and recording plan
- [x] 6. README and resume
- [x] 7. Interview guide
- [ ] 8. Deployment on hold

Resume commands were `git status`, `git log --oneline -15`, `npm test` (15 passed), `python3 -m unittest discover -s experiments/kaggle` (4 passed), `PYTHONPATH=ml python3 -m unittest ml/test_paired.py` (1 passed). System Python lacks pytest. Docker socket unavailable at resume. The later verification used a virtual environment and Terminal access.

After confirming independent provenance, run `python3 benchmarks/score_review.py private-feedback/reviews.json` and optionally append a second review path. Scores each reviewer separately, with per-class recall for the deferred subset and exact reviewer agreement. Never treat the earlier AI comparison as human review.

## Submission performance · 20 December 2026

PR #1 merged at 465342d32d40b7ddb6ca1b2d7ef9fc95ee9f4d06. PR #2 remains open. Main run 50599854798 failed twice at 211.64 ms and 352.09 ms burst submission p95 despite 100/100 accepted each time. Both exceeded the strict 200 ms limit. No changes to the thresholds, concurrency or background work.

Created feature/submission-performance from 465342d. Local npm test passed 15 before instrumentation and 17 afterwards. python -m pytest -q ml (7, one warning), python -m unittest discover -s experiments/kaggle (4), python -m unittest discover -s benchmarks -p test_score_review.py (3), python3 checks/claims.py, python3 checks/data_card.py and git diff --check passed. Docker socket blocked locally. Next run Backend checks in free CI. SUBMISSION_TIMING=1 enables per-request duration measurements for connection acquisition, session lookup, insert/replay and handler through submission return. The default is off. Only durations are exposed. Use the containers job in .github/workflows/test.yml for both k6 profiles, including docker run --rm --network host -e BURST=1 -i grafana/k6:latest run - < ops/load.js. Compare phase means because percentiles do not add. No diagnosis yet.

70479e0 · Backend checks 50600635659 passed 4/4. Containers job 156134531914 accepted 100/100 in the burst at 128.86 ms p95. Mean client duration 74.92 ms versus 8.69 ms inside the measured handler (pool 3.69 ms, session 2.58 ms, write 1.97 ms). This run does not reproduce the two earlier failures. Most of this burst's elapsed time was outside the measured handler. Compare the same host-port burst with an additional diagnostic burst on the internal Compose network. Use docker run --rm --network relaydemoci_default -e DIRECT=1 -e BURST=1 -i grafana/k6:latest run - < ops/load.js. Shared-clock estimates include scheduling and are approximate. Retain all gate results. Moved this log before the earlier entries to avoid an end-of-file conflict with PR #2.

a9598f5 · 50600932588 passed 4/4. Job 156135455055 accepted 100/100 for both bursts. Host p95 169.21 ms, mean 98.94 ms (estimated before handler 88.47 ms, handler 10.01 ms, after 0.45 ms). Direct network p95 127.73 ms, mean 70.39 ms (before 63.60 ms, handler 6.35 ms). Most elapsed time precedes Express entry on both paths. This does not identify a unique cause for the original failures. Host remains the gate. git merge-tree --write-tree HEAD e2a999b caught another log conflict because 613a48f is the common base. Moved this section between unchanged headings and confirmed git merge-file -p against both histories.

Next reduce synchronous JWT setup, without caching identities or authorizations. node auth/benchmark-verification.js on Node v25.3.0 (throwaway key, warm-up excluded, nine samples of 100) gave median 1.49 ms raw vs 0.31 ms prepared. Verify in Node 22 in the same runner as the load test. Added HTTP assertions for a logged-out token and disabled timing headers. Run npm test, git diff --check and the unchanged host-port gate.

0baf404 · All four checks passed in 50601190201. Containers job 156136268760 reported 100/100 accepted, host burst p95 117.70 ms (mean 68.62 ms including 62.62 ms estimated before Express), direct burst p95 99.29 ms. Node v22.24.0 median over nine samples of 100 verifications, 2.88 ms raw and 0.90 ms prepared. This isolated saving cannot explain the full run-to-run variance. git merge-tree --write-tree HEAD e2a999b now succeeds. npm test passed 18 with legacy-token, wrong-key, algorithm and expiry coverage. Next measure first-socket accept to Express and compare a separate 100-request GET /health control on the same host port. For instrumented CI push with the profile-submit marker in brackets. Normal runs leave profiling off. PR checks will scan full history and the checkout with the existing redacted Gitleaks image.

d9a90cc · 50601541965 passed 4/4. Job 156137398831 measured a slower 191.80 ms burst submission p95, 100/100 accepted. Mean 106.78 ms including an estimated 71.77 ms before Express, 2.03 ms on average from first socket acceptance to handler entry (overlapping interval). Handler mean 34.37 ms included 23.40 ms acquiring connections. Write p95 reached 59.55 ms in the burst and 145.93 ms under the regular profile. Direct burst p95 98.95 ms and separate health-only control p95 26.53 ms. These identify variability on both sides of the handler boundary. The earlier failures have no traces. Next remove a second pool checkout on creation by checking the verified session in the same PostgreSQL statement. The submit_sql measurement now includes session validation. Check the guarded insert, revoked tokens, concurrent replay and existing RBAC in CI. Local Mac disconnected after the clean git merge-tree --write-tree HEAD e2a999b check on d9a90cc. Continue via the GitHub feature ref only.

a40b8c3 · Backend checks [50602012627](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50602012627) passed 4/4. Test job 156138932655 passed 18 Node tests and 6 Jest/Supertest tests including session revocation, validation and simultaneous idempotency retries. The new test counts one SQL statement for a fresh keyed ticket. Job 156138932567 passed browser checks and measured 100/100 accepted, submission p95 25.47 ms in the regular run and 100.61 ms in the original host-port burst. Burst mean 55.25 ms, estimated pre-handler 47.71 ms, handler 6.85 ms including pool 3.69 ms and SQL 2.81 ms. Direct burst 81.21 ms p95, separate health control 23.95 ms p95. The direct-network pool mean was higher (8.80 ms versus 6.48 ms on d9a90cc). These are isolated CI samples and include no background inference in the response. Earlier missed gates stay recorded. They cannot be attributed solely to the database or JWT work.

Repeat with npm test and the Backend checks workflow. Normal PR checks use the default API path with diagnostics off. For extra timings, use a push with [profile-submit] in its commit message, or set SUBMISSION_TIMING=1 before starting the Compose API and run the same ops/load.js commands above. The additional network comparison and health control are separate from the original gate. Next confirm the uninstrumented PR run and redacted full-history scan, then wait for explicit approval before merging this separate PR. PR #2 stays open. No deployment.

## Previous status

Phases 1, 2, 4 and 5 complete within the agreed scope. Phase 3 awaits independent human decisions only. No AWS deployment. Main unchanged. The release is distilbert-v1. The final [build](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50333277362) passed all four jobs on 1513310. k6 accepted 100/100 in each scenario. Submission p95 was 37.55 ms at 10 virtual users and 164.55 ms for the 100-user burst, slower than the earlier 156.29 ms. The intermediate burst was 185.47 ms. Exact commands in README. No inference time is included in these latency measurements.

Next have an independent person open local private-feedback/review.html and export reviews.json. Run `python3 benchmarks/score_review.py private-feedback/reviews.json` against the unchanged fixture. Only report the result after checking its source. Mock tests passed for form export and scorer input shape. The received export identifies Claude as the labeler. Independent human decisions are still pending. Check the demo manually before recording. See benchmarks/demo.md, benchmarks/resume.md, MODEL_CARD.md and SECURITY_AUDIT.md.

## Work log

### Phase 1 · Preservation

Started from feature/placement-triage at f6a70b5. Awaiting storage approval. Next verify artifact 17232878213, preserve and replay. Main and AWS untouched.

Verified GitHub training tree, artifact metadata and local split. See MODEL_CARD.md for hashes, provenance and historical results. Ran `shasum -a 256 data/test-tickets.json` and `python3 ml/audit.py` (824 train, 200 test). Added offline replay with pinned archive and fixture digests. Next verify the downloaded ZIP and run the replay command in MODEL_CARD.md. Storage and publication still pending.

## Phase 2 · Local work while Phase 1 downloads

Security review and local hardening recorded in SECURITY_AUDIT.md. Ran `npm test` (15 passed) and `DB_PASSWORD=dummy JWT_SECRET=dummy docker compose --profile ai --profile monitoring config --format json` (only 127.0.0.1 ports 3000 and 3001). Integration checks and external scans pending. No AWS calls.

## Phase 3 and 4 preparation

Added paired scoring and separate blinded review export. Ran `PYTHONPATH=ml python3 -m unittest ml/test_paired.py` (passed). No human judgments available. After running the hybrid benchmark in a clean checkout, have an independent reviewer label private-feedback/blind.json without seeing the ground truth. Score an ID-to-category JSON map with `python3 ml/paired.py private-feedback/predictions.json private-feedback/reviews.json`. New k6 and full inference pending.

Ran `ruby scripts/check-stack.rb` locally. Template parses and checks for no public IP, no inbound rules, IMDSv2 and encrypted disk passed. CloudFormation schema lint outstanding. No deployment.

## Phase 1 · Archive recovered

Local ignored ZIP passed `shasum -a 256 models/distilbert-five-labels.zip`, `unzip -tq models/distilbert-five-labels.zip` and `unzip -p models/distilbert-five-labels.zip model.safetensors | shasum -a 256`. Stored metrics JSON equals benchmarks/distilbert.json. Local replay verified both hashes then stopped at missing torch. Owner approved GitHub Release and training tag. Added a digest-locked publish and redownload workflow. Next confirm release and clean inference. Phase 2–4 drafts remain local until separately committed.

## Security implementation

Release workflow 50330919669 verified ZIP but GitHub denied tag creation on the old commit (403). Awaiting approval to tag the feature release commit instead. Local `sh scripts/fetch-model.sh` checked and extracted the existing ZIP, verifying each file. Added rate-limit test and submitted Phase 2 server changes for CI.

## Portfolio draft

Ran `npm run baseline` (TF-IDF 176/200 on fold zero, 877/1024 across five folds). Checked dashboard demo script against current retry behavior. Prepared timed walkthrough and `sh scripts/demo.sh` for a new checkout. Ran `sh -n scripts/demo.sh` only. CI and model replay pending.

Security CI 50331171268 failed a CSP assertion on an unbuilt dashboard. Express returned its 404 default policy. Test the health route in the API job and assert the actual root document policy in the built Playwright job. Ran `node --check checks/browser.cjs` and `node --check checks/http.spec.js`. Recheck both jobs.

Owner approved release tag on the feature release commit after the historical tag denial. Training provenance remains fixed. Publish and verify the exact ZIP on GitHub using preserve.yml. Owner also approved temporary audit tools and clean inference on free runners.

HTTP suite passed 6/6 in job 155259864476. Release commit ea60a39. Added read-only full-history, Node, Python and CloudFormation CI checks. See .github/workflows/audit.yml for exact commands. No AWS access or live deployment.

GitHub lists the distilbert-v1 release with the 247037151-byte ZIP. Switched inference and grouped checks to the digest-verified release. Run `sh scripts/fetch-model.sh`, then the offline replay from MODEL_CARD.md. Added paired and blind scoring tests. The hybrid check uses the commands in .github/workflows/kaggle.yml. No training triggered.

Release redownload and SHA passed in 50331679709. Security 50331740594 passed Gitleaks, web audit and cfn-lint. Root had 3 findings, auth 2, checks 18 including transitive dependents. pip-audit failed resolving the CPU build on PyPI. Normalize only the torch local build suffix for advisory lookup. Test patched dependency overrides and generate lockfiles in a free runner with scripts disabled and a clean-audit gate. Earlier CI 50331445043 passed all four jobs.

Lock refresh 50332133256 passed and committed 058f196. Verified local lock blobs. Adopt npm ci for auth, dashboard and checks. Python audit 50332133175 flagged Transformers 4.57.6. Upgrade runtime to 5.10 or newer within v5, repeat the strict audit and model checks without changing thresholds. Re-run k6 on the locked build.

## Phase 1 complete

Release distilbert-v1 verified independently on disk, in publication CI and in clean replay 50331875501 (200 holdout, accuracy 0.905 and macro F1 0.903206022352968). Also 16/16 authored integration suggestions matched, split 8 direct and 8 deferred. Confirm the GitHub Release digest by hand against MODEL_CARD.md. Feature release tag and original training commit are distinct. Future training outputs stay candidates until separately approved for publication.

Paired inference 50331875441 measured 159/168 for both automatic classifiers, 177/195 for DistilBERT alone and 174/195 including Qwen suggestions. Human accuracy remains unknown. Repeat grouped Kaggle and frozen checks using the release. Emit deferred fixture IDs to enable an offline independent review without exposing labels to reviewers.

## Security and deployment checks complete

Seven jobs passed in 50332489599, including history and dependency checks, cfn-lint and Ruby policy checks. No deployment. See SECURITY_AUDIT.md for scope and commands. Build 50332489776 passed 4/4. Both k6 runs accepted 100/100 synthetic submissions. Ten-user p95 was 33.22 ms. The 100-user burst p95 rose to 185.47 ms from 156.29 ms. It passed the unchanged 200 ms threshold. Reproduce with README Linux Docker commands. Review runner variance before making performance claims.

Kaggle replication 50332755915 job 155264492594 produced 0.87162 on 50,000 incidents against historical 0.87164. Both round to 87.16%. See benchmarks/generalization.md. Never replace the deployed estimator from this audit.

## Portfolio and verification

Prepared a 150-second script and evidence-scoped bullets in benchmarks/demo.md and benchmarks/resume.md. Prepared the README setup helper and commands. Verified the upgraded Transformers 5.27.1 release replay (50332489670) matched both target metrics. The frozen run 50332755915 returned 177/195 and identified 27 review IDs. Prepared local private-feedback/review.html with titles, descriptions and opaque IDs only. It requires independent decisions and generates reviews.json. Do not count the ground truth as human feedback. Next check the final k6 and paired logs.

Upgraded hybrid run 50332489733 job 155263549334 matched paired counts exactly. Updated benchmarks/hybrid.md with latency increases and full comparison. Verified setup in an isolated shell with synthetic openssl and docker stubs, including mode 0600 and preserving an existing config. Simulated 27 browser form selections and checked export structure in memory using Node, without recording any human decisions. Check the form manually in a browser.

## AI-assisted review simulation (Claude-suggested labels)

Verified all 27 frozen IDs from the supplied HTML by parsing the embedded JSON without executing scripts. Ran `python3 benchmarks/score_review.py private-feedback/claude.json` (input SHA-256 367fd6f0efb28de051c3c80af9023545d29dfd5132fd752eee93be0c59716245). Claude matched 20/27. Combining those predictions with 159 automatic matches gives 179/195 in an AI-assisted review simulation (Claude-suggested labels) only. Files remain local. Next obtain blinded human decisions from a different reviewer who has not seen the predictions or reference labels.

### Dashboard checkpoint · base c1023f9

Added responsive introduction and ticket workspace, live connection status, delayed chart loading with text fallback, explicit review and score states, keyboard navigation and list retry. Extended checks/browser.cjs. Ran `npm test` (15 passed), `npm run build --prefix web` (320.00 kB entry chunk and lazy chart), `node --check checks/browser.cjs` and `git diff --check`. Ran `PIP_CERT=/etc/ssl/cert.pem .venv/bin/pip install fastapi httpx pytest` and `.venv/bin/python -m pytest -q ml` (7 passed, Starlette httpx deprecation). Next verify Playwright and CI. Docker Desktop started but the sandbox denied socket access.

### Local and demo verification · base ffcb67e

CI 50458485474 passed API, ML and dashboard build. Playwright correctly caught duplicate “Agent activity” text in explanatory copy. Changed the copy, retained the assertion. Burst 100/100, 166.79 ms submission p95. The sandbox denies Docker socket access even after Desktop starts. Compose config passes with dummy environment. Use a clean clone and `sh scripts/verify-mac.sh` from Terminal. This starts a separate Compose project, runs tests, checks the browser flow and preserves the k6 exit status. Node 15 and Pytest 7 passed locally. Prepared demo setup in benchmarks/demo.md. Ran `sh -n scripts/verify-mac.sh`, `node --check scripts/seed-demo.js` and checked that seeding refuses a missing demo project name. Next check browser and seed CI.

### Browser pass and demo response fix · base 51d1936

Playwright passed in 50458695957 including mobile, keyboard focus, retry, real-time status and human review. Seed failed because registration returns HTTP 201 plain text. Handle that explicitly without loosening ticket response parsing. Ran `node --check scripts/seed-demo.js`, `npm test` and `.venv/bin/python -m pytest -q ml`. Mac verification awaits Terminal output from mac-check19 at 51d1936. Next recheck seed CI and finalize docs.

### Mac run started · 4c3e18f

The local log confirms arm64 and a clean 51d1936 verification clone. This build includes the final dashboard. The follow-up 4c3e18f only changes the seed registration response and progress. Reproduce from a new clone with `sh scripts/verify-mac.sh`. Track the log separately from GitHub Linux. Pending independent human review and final test output.

### Seed confirmed and layout inspection · base 4c3e18f

All four jobs passed in 50458917007. Six synthetic tickets from `node scripts/seed-demo.js` produced four automatic and two manual routes in the rules profile. 100/100 submissions passed, burst p95 156.61 ms. Desktop artifact showed the left edge of a long category label clipped. Wrap multiword chart labels and scale height with row count. Ran `npm run build --prefix web`, `npm test` and `git diff --check`. Next inspect the fresh artifact. Mac PostgreSQL startup still pending.

### Final verification · code 5b3ed8d

Mac arm64 at 51d1936 ran `sh scripts/verify-mac.sh 2>&1 | tee ../mac-check19.log` in a fresh clone. First readiness call failed during startup, retry succeeded. Node 15/15, Pytest 7/7 with a Starlette httpx deprecation warning, dataset tests 4/4, Jest/Supertest 6/6, Playwright passed. k6 100/100 successful at 65.97 ms p95 on the local rules stack, exit 0. The log and browser screenshots remain local. For this Mac project run `cd ../mac-check19 && COMPOSE_PROJECT_NAME=relayverifyd7e8706c83cf67ae docker compose stop` from relay19 to stop without removing data.

[Latest Linux run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50459157852/job/155694488676) passed 4/4 jobs after the demo seed fix and chart wrapping. Inspected desk.png and confirmed the full category names fit. Linux k6 used `docker run --rm --network host -i grafana/k6:latest run - < ops/load.js` and `docker run --rm --network host -e BURST=1 -i grafana/k6:latest run - < ops/load.js`. Both accepted 100/100. Ten-user p95 worsened from 37.55 to 44.95 ms. Burst p95 was 163.74 ms versus 164.55 ms previously. Timings exclude inference. No model metrics changed.

Updated README, benchmarks/resume.md and benchmarks/interview.md. Checked relative links and coverage context. Rehearse the recorded flow using benchmarks/demo.md, confirm the provider and hide synthetic account passwords. No video recorded or deployment attempted.

## Frontend upgrade

Base e3490e6. Step 1 audit. TypeScript and Vite production build passed. Read-only app inspection next.
Read-only audit harness uses a disposable stack with project-local synthetic accounts. Run `node scripts/seed-demo.js` then `node checks/capture.cjs before` in the environment defined in desk.yml. Docker socket and browser launch unavailable to this local sandbox. Existing browser regression suite runs in parallel on Linux. No application files changed.

### Step 1 · base 77d13d7

The old landing page explains generic support but omits the routing workflow and benchmark scope. Desk totals, chart, new ticket form and long ticket cards compete for space. Full messages and edit forms repeat down the queue. No SLA countdown, per-ticket explanation, dedicated review workspace, analytics breakdown or dark palette. Native controls are reachable but there is no directional ticket navigation. A loading paragraph, error retry and plain empty message exist. History failures require closing and reopening. Review scores are absent for Qwen and must stay absent. The ticket API has no active threshold and no original score on the review path. Previous corrections must stay in the history table. Do not infer review reasons from the zero sentinel.
Baseline CI 50460287764 passed all four jobs. Capture 50460287891 produced nine PNGs including narrow screens. On mobile the composer precedes the queue. Pale control borders and small tracked uppercase labels make scanning harder. Contrast requires automated retest.

### Step 2 · approved design
Paper #F5F6F1/#0F1C1D, surface #FFFFFF/#182B2B, ink #172D2B/#F1F5EB, muted #506560/#B2C9C2, route #006A56/#64E4BF, attention #974000/#FFB177. System sans with mono timers and IDs. Type 12/14/16/20/28/48 and gaps 4/8/12/16/24/32. Compact ruled queue stacking on phones, expandable decision trace, focused review with cancellable save, scoped analytics, split landing with benchmark sources. Approved before implementation. Next build queue and verify keyboard behaviour.

### Step 3 · a54bc12
Queue, theme, current urgency SLA countdown per migration 005 and keyboard navigation built. `npm run build --prefix web` passed. Next verify in Chromium and explain routing.

Detail and review from fcdd4bc. Model and router defaults are references only. Review uses the existing versioned POST after five seconds with cancellable timer. npm run build --prefix web passed. Next analytics and landing.

Analytics and landing from e8ee3bf. Queue CI 50460822106 passed 4 jobs. npm run build --prefix web passed. Counts reflect current state, including only recorded escalations. Landing uses README screened results. Next run browser evidence and AI integration.

eee969b · Step 5. node --check checks/capture.cjs and node --check checks/scores.cjs passed. Run node checks/capture.cjs after via desk.yml. Navigation on landing, snapshots for authenticated screens. Next inspect violations.

82ca440 · 50460946393 failed on duplicated Agent activity text. Changed copy, kept strict assertion. npm run build --prefix web, sh scripts/fetch-model.sh, sh -n scripts/verify-ai.sh and node --check checks/ai.cjs passed. Run sh scripts/verify-ai.sh with checks Playwright installed. M4 execution requested, free Linux run planned, workflow still local at recovery.

### Recovery · 82ca440
Local and GitHub HEAD matched. Stash empty. Three modified and three untracked files approved for completion. No CLAUDE.md. Human labels still absent. CI 50461113271 passed Jest/Supertest 6 but stopped at stale Relay title check. Capture 50461113251 found label mismatch, transient opacity contrast and Linux sandbox launch failure. Updated the exact HTML title assertion, account label, hover treatment and isolated runner launch. Unchanged Playwright history assertion.
Local npm test passed 15, .venv/bin/python -m pytest -q ml passed 7 with one warning, .venv/bin/python -m unittest discover -s experiments/kaggle passed 4. Local PostgreSQL init denied shared memory, Chromium denied Mach bootstrap and Docker socket denied. Use Linux checks for those tests.
Next run node checks/capture.cjs after and sh scripts/verify-ai.sh via desk.yml with temporary Playwright, axe-core and Lighthouse. Compose config lists eight services. Mac live AI run unverified.

6756dbd · Production build passed. Inspection caught a quoting error in the Linux-only Lighthouse launch options that node --check did not catch. Corrected and added keyboard navigation assertions to node checks/capture.cjs after. Next check the capture and integration jobs.

### Browser verification · 2f786c9
All four jobs passed in 50489475227. Run 50489475189 used node checks/capture.cjs after. Twelve axe scans reported zero violations and no overflow at the sampled widths. Lighthouse landing navigation performance/accessibility/best practices/SEO 100/100/96/90. Authenticated snapshots queue and detail 0/98/100/75, review 0/98/100/75, analytics 0/100/100/75. Snapshot performance zero is raw output without navigation timing, not a page-load measurement. Keyboard flow passed. Visual inspection found faint Chart.js labels in dark mode. Set explicit tick colours and repair heading order. npm run build --prefix web and node --check checks/scores.cjs passed. Next repeat screenshots and scores.

95f8116 · Integration 155788555016 verified ML readiness, monitoring, DistilBERT auto and Qwen manual routing. Undo wrote zero rows. The correction then saved the original suggestion instead of the edited category. Preserve the draft by ticket ID and version and check the selection before and after Undo and explicit refresh. Run sh scripts/verify-ai.sh on an isolated runner. Next verify the database and live update.

6e29534 · 95f8116 passed the four suites in 50489780946 and capture 50489780812. Lighthouse accessibility now 100 for all four, other categories unchanged. Preserve urgency as well as category and verify both fields after cancellation in checks/browser.cjs. npm run build --prefix web and node --check checks/browser.cjs passed. Next confirm integration 50489897840 and archive fresh evidence.

### Step 5 · 37e75ab
[Standard checks](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50490000705) passed all four jobs, including six Jest/Supertest tests, both k6 checks with 100 of 100 successful per run, and Playwright correction, Undo and live update. Local npm test 15, .venv/bin/python -m pytest -q ml 7 with one warning, .venv/bin/python -m unittest discover -s experiments/kaggle 4. npm run build --prefix web passed.
[Browser evidence](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50490000706) passed. Twelve labelled synthetic screenshots under docs/screenshots/after. No horizontal overflow or automated axe violations in the sampled states at 360 or 1440 CSS pixels. This does not establish full WCAG compliance. Review the 360px controls and dark chart by eye.

| Lighthouse mode | Performance | Accessibility | Best practices | SEO |
|---|---:|---:|---:|---:|
| Landing navigation | 100 | 100 | 96 | 90 |
| Queue and detail snapshot | — | 100 | 100 | 75 |
| Review snapshot | — | 100 | 100 | 75 |
| Analytics snapshot | — | 100 | 100 | 75 |

Snapshot performance output was zero without a navigation timing sample. Reproduce on an isolated Linux runner using the capture job in .github/workflows/desk.yml with STAGE=after. Run docker compose up -d --build, wait for /ready, node scripts/seed-demo.js, npm install --prefix checks --no-save playwright axe-core lighthouse, checks/node_modules/.bin/playwright install chromium, node checks/capture.cjs after. Run node checks/browser.cjs on the separate disposable stack from test.yml after the k6 fixtures. No real customer inputs.

[Full AI integration](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50489897840/job/155790033812) passed on Linux at 6e29534 with sh scripts/verify-ai.sh. Two synthetic probes validated DistilBERT automatic routing and Qwen review. Undo left zero review rows. Refresh retained the edit, PostgreSQL stored the correction and the customer view received the update. These are workflow checks, not accuracy data. Later urgency draft change tested by the standard Playwright suite at 37e75ab. Dark chart labels visually rechecked. Next verify this optional AI stack on the Mac when host access permits. The earlier Mac rules run is separate. Human scoring waits for independent exports. Deployment remains on hold.

## Finish checklist · 19 December 2026

Base 70f6225 matched GitHub. Clean tree and no stash. No CLAUDE.md. Ran git branch --show-current, git status, git stash list and git log --oneline -20. npm test 15 passed, .venv/bin/python -m pytest -q ml 7 passed with one warning, .venv/bin/python -m unittest discover -s experiments/kaggle 4 passed, npm run build --prefix web passed. CI 50490292359 passed all four jobs. Docker socket denied here.
- [x] 1. Local verification. Earlier pending entry superseded by the Mac log from sh scripts/verify-ai.sh using an existing Playwright install via NODE_PATH and PLAYWRIGHT_BROWSERS_PATH. Both routing paths, monitoring, Undo, correction, feedback and customer update passed. Reproduction in README.
- [x] 2. Linux inference timing complete. Optional Mac CPU comparison pending.
- [ ] 3. Human review awaits independent exports.
- [x] 4. Hygiene.
- [x] 5. Consistency.
- [x] 6. Fresh checkout.
- [x] 7. Frontend already complete, see 37e75ab above.
- [x] 8. Portfolio.
- [x] 9. Interview.
- [x] 10. Candidate verified and [PR #1](https://github.com/sahilsharma6162/triage-ticketing-system/pull/1) opened for review. No merge or tag.
- [ ] 11. Deployment on hold.

70f6225 · Added checks/inference.py. Run TIME_INFERENCE=1 sh scripts/verify-ai.sh or sh scripts/time-inference.sh PROJECT on the existing isolated project. One warm-up pass and three sequential passes over 16 synthetic regression inputs. Median and nearest-rank p95 math checked with Python ranges. Timers wrap actual calls in a separate process. No model or worker code edits. Next inspect Linux and Mac results and full-history plus directory Gitleaks checks.

a82c21f · Stage 3 form readiness verified with .venv/bin/python checks/verify_blind.py. Initial comparison with raw fixture IDs was invalid. The scorer hashes pairs of title and description. All 27 hash IDs, source text pairs and export control passed. No decisions created. When human files arrive use python3 benchmarks/score_review.py private-feedback/reviews.json with an optional second independent path.
Stage 4 · Gitleaks job 155798991633 passed history and directory checks. MIT license present. Added log, private key, model and cache exclusions. git check-ignore demo.log .env.test models/x .cache/a .venv/x private-feedback/blind.json matched all six. Generator removal completed in 1ec4aae after approval.
Stage 6 · scripts/verify-mac.sh rejected the current feature branch. Fixed the branch guard and made the CA path conditional. sh -n scripts/verify-mac.sh passed. Next run the README path on a fresh Linux checkout via [clean-check] and inspect timing CI.

543a891 · Stage 5. python3 checks/claims.py matched the accuracy, F1, coverage, paired comparison and priority results against distilbert.json, grouped.json and hybrid-screened.json. CI 155694488676 and local mac-check19.log confirm 100/100 and submission p95 of 163.74 ms and 65.97 ms respectively. Reviewed MODEL_CARD.md, SECURITY_AUDIT.md, README, interview, resume, demo and web/main.tsx. Clarified burst vs sustained-duration scenario, Redis report caching, final retry behaviour and Undo. Next inspect clean-check and ML timing.

6a20c46 · Removed only the approved unused generator. shasum -a 256 data/test-tickets.json still matches MODEL_CARD.md. Gitleaks passed at 543a891. Fresh checkout 543a891 passed sh scripts/verify-mac.sh on Linux in [155799460316](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50492956048/job/155799460316). Docker Compose, 15 Node, 7 Pytest, 4 dataset, 6 Jest/Supertest, browser and k6 passed. This separate 100-user rules run accepted 100/100 at 120.82 ms submission p95. Historical reference runs unchanged. Stage 7 skipped as finished. Next record timing and portfolio materials.

1ec4aae · Stage 8. node --check scripts/seed-demo.js passed. The seed sends six synthetic examples. git ls-files docs/screenshots/after lists 12 captures. The 0:00–2:30 script now includes Undo. Copy in benchmarks/portfolio.md is a draft only.
Stage 9. grep -c '^### [0-9]' benchmarks/interview.md returned 10. python3 checks/claims.py passed. Next append inference measurements and prepare review notes. No human decisions received.

1ec4aae · Stage 2. TIME_INFERENCE=1 sh scripts/verify-ai.sh passed on x86-64 Linux Docker at a82c21f, job 155798991883. Independently sorted SAMPLES_MS from that run. DistilBERT 48 calls, median/p95 22.60/39.74 ms. Ollama Qwen3:4B HTTP 24 calls, 1962.47/2159.42 ms. Direct and review path n=24 each, 20.82/38.14 and 1992.86/2190.20 ms. Ollama reported nonzero VRAM. No Mac inference timing log present. Run sh scripts/time-inference.sh PROJECT on that host for a separate CPU result. Next freeze checks and PR.

d4ef82e · Stage 10 candidate. RELEASE_NOTES.md records training identity, scope, results and limitations. shasum -a 256 models/distilbert-five-labels.zip models/model.safetensors matched both MODEL_CARD.md digests. npm test passed 15, .venv/bin/python -m pytest -q ml passed 7 with one warning, .venv/bin/python -m unittest discover -s experiments/kaggle passed 4, npm run build --prefix web, python3 checks/claims.py, .venv/bin/python checks/verify_blind.py and git diff --check passed. CI now also checks reported metrics and dataset tests. Next run final desk, integration, full-history and fresh-checkout jobs. Open review PR only. No merge or new tag.

### Review freeze · 89a45d5 · 19 December 2026

The [four standard jobs](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50493508435) and [four desk jobs](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50493508551) passed. This supersedes the pending check entry. Rechecked git branch --show-current, git status, git stash list, git log --oneline -20. No stash or outstanding edits. No CLAUDE.md. The commands in the preceding entry passed again. Pytest reported a Starlette TestClient/httpx deprecation warning.

- sh scripts/verify-mac.sh on a fresh Linux runner passed 15 Node, 7 Pytest, 4 dataset, 6 Jest/Supertest tests, Playwright and 100/100 k6 requests. Submission p95 rose from 120.82 to 133.08 ms on this separate run. The standard container job ran docker run --rm --network host -e BURST=1 -i grafana/k6:latest run - < ops/load.js and measured 120 ms for 100/100.
- TIME_INFERENCE=1 sh scripts/verify-ai.sh passed both routes and feedback. Same synthetic timing method as a82c21f. The Linux repeat was slower. DistilBERT n=48 median/p95 24.99/43.04 ms, Ollama n=24 2340.55/2549.09 ms, automatic path n=24 23.43/41.85 ms and review path n=24 2371.63/2575.18 ms.
- node checks/capture.cjs after with the desk workflow passed 12 axe scans. Lighthouse accessibility was 100 on landing, queue/detail, review and analytics. Both Gitleaks scans reported no findings.
- PR #1 targets main for owner review. Pending items are independent reviewer exports, optional Mac CPU timing and owner review. Do not merge, tag or deploy without approval. Run git log -1 --oneline for the documentation checkpoint.

## Closeout · 19 December · base 212c89b

Resumed on feature/frontend-upgrade with git branch --show-current, git status, git stash list and git log --oneline -20. No stash, no CLAUDE.md. npm test passed 15. .venv/bin/python -m pytest -q ml passed 7 with one warning. .venv/bin/python -m unittest discover -s experiments/kaggle passed 4. npm run build --prefix web, python3 checks/claims.py and .venv/bin/python checks/verify_blind.py passed.
- [x] 1. AI-assisted review simulation (Claude-suggested labels). Humans supplied no labels for this comparison. Claude is outside the product. git grep -inE 'Claude|91[.]79|179/195|94[.]64' -- '*.md' web verified scope. 179/195 and 177/195 are comparable. Displayed gap 1.02 points, two tickets.
- [x] 2. Form and analysis ready. Independent scoring still pending two exports.
- [x] 3. Inspected five General Inquiry disagreements without relabeling.
- [x] 4. PR #1 reviewed. Merge summary prepared. Await owner approval.
- [ ] 5. Merge and release actions blocked on explicit approvals.
- [ ] 6. Optional CPU timing.
- [x] 7. Demo recording checklist and scene cues prepared.
- [ ] 8. Deployment on hold.

53e7178 · Task 2. benchmarks/reviewers.md contains the invitation and private scoring procedure. python3 -m unittest discover -s benchmarks -p 'test_score_review.py' passed three DUMMY-only tests. The form generated by benchmarks/build_form.py matched the existing private HTML byte for byte. node --check checks/form.cjs passed. Next verify offline opening plus dummy export in CI, then inspect General Inquiry. No real reviewer files scored.

1c5996d · Task 3. The prior CI retained aggregates only. The five approved General Inquiry mismatch IDs were selected by matching the original Claude export against frozen references. REPLAY_INQUIRY=1 sh scripts/verify-ai.sh reruns the two existing models on title and description only. Syntax and input field checks passed. Next record replay provenance. No decisions or labels written.

c587abb · Playwright job 155811498209 confirmed the blank offline form opened and dummy-only export matched all synthetic choices. Task 7 preparation uses the seeded Suggestion case in the AI profile with a route check before narration. node --check scripts/seed-demo.js and git diff --check passed. Optional Task 6 script sh scripts/time-cpu.sh PROJECT checks Mac host chip, Docker memory and zero Ollama VRAM, excludes one warm-up and measures 36 distinct synthetic inputs per model. sh -n scripts/time-cpu.sh passed. PYTHONPATH=ml:checks python3 verified 36 distinct pairs, review hints and nearest-rank math. Local Docker access denied. No CPU timings claimed. Next inspect the five-row replay and PR checks.

e5ae9d3 · PR review found unconditional HTTP path logging. Made diagnostics opt-in and limited them to method, route template and status. Prometheus remains active. 50497181549 failed the unchanged k6 p95 <200 ms gate at 258.86 ms. Concurrent 50497176865 passed at 130.25 ms on the same SHA. Both accepted 100/100. Cause unproven. Retain both outcomes. Next verify on the final head. Clean job 155811698733 at c587abb passed at 166.13 ms. git diff --check 0935dca...HEAD passed.

f582d2b · Task 3 verified via REPLAY_INQUIRY=1 sh scripts/verify-ai.sh at c587abb, job 155811698941. benchmarks/inquiry.md reports five frozen mismatches and separates historical Claude labels from fresh model predictions. No fixture labels changed. The same Linux timing job reported zero Ollama VRAM and slower DistilBERT median/p95 36.72/52.53 ms (48) and Qwen HTTP 2831.50/3397.83 ms (24). It is not a Mac run.
Task 4 read-only PR review used git diff --name-only 0935dca...HEAD, git ls-tree -rl HEAD, git diff --check 0935dca...HEAD and git grep for personal paths, breakpoints and evaluation wording. No tracked private environment, weights, logs or dependencies found. MIT license present. Scans passed at f582d2b. See benchmarks/premerge.md. Review PR #1 only. Next verify final head and wait for explicit merge authorization.

f582d2b · Both standard runs passed (50497510207 PR and 50497505484 push). PR k6 burst 117.62 ms and push 102.64 ms p95. sh scripts/verify-mac.sh in 50497505488 passed including 6 Jest/Supertest, browser and a slightly slower 169.56 ms p95 fresh-checkout burst. Each burst accepted 100/100. Existing 200 ms limit unchanged. Local npm test 15, .venv/bin/python -m pytest -q ml 7 with one warning, .venv/bin/python -m unittest discover -s experiments/kaggle 4, python3 -m unittest discover -s benchmarks 3 dummy cases, python3 checks/claims.py, .venv/bin/python checks/verify_blind.py, npm run build --prefix web and git diff --check passed. No Mac CPU result or human exports available.

## Evaluation expansion

19 December 2026 · Base and last verified code commit `613a48f55fd41d1e74490abdcfc4a6dd59a06fe8` on feature/frontend-upgrade. The preceding log ends at f582d2b. The next commit recorded the inquiry and pre-merge reports. No CLAUDE.md present. Clean base, empty stash. New local branch feature/larger-eval. No push, PR edit, model change or data change.

- [x] 1. Read-only data inventory. Totals reported before branching. Counts below precede any new deduplication.
- [ ] 2–9. Paused before cleaning. Decide whether to source licensed public data for all eight categories (recommended), use grouped cross-validation on five, or accept a smaller five-category holdout. Obtain specific source and licence approval before downloading. No new independent human labels available.

| Category | Local raw | Local complete | Tobi proxy | Bitext supplement | Bitext challenge |
|---|---:|---:|---:|---:|---:|
| Technical Support | 205 | 205 | 5,019 | 0 | 0 |
| Billing & Payments | 205 | 205 | 1,568 | 741 | 853 |
| Account Access & Security | 205 | 205 | 4,157 | 987 | 989 |
| Feature Request | 205 | 205 | 1,595 | 0 | 0 |
| General Inquiry | 205 | 204 | 525 | 975 | 969 |
| Shipping & Delivery | 0 | 0 | 12 | 2,577 | 743 |
| Returns & Exchanges | 0 | 0 | 914 | 0 | 0 |
| Privacy & Data | 0 | 0 | 269 | 0 | 0 |
| Total | 1,025 | 1,024 | 14,059 | 5,280 | 3,554 |

Local fixture is partly synthetic with no separate dataset licence identified. Three workspace copies have identical SHA-256 matching MODEL_CARD.md. test_1008 lacks a description. All complete rows already participated in the earlier evaluation workflow (824 training, 200 holdout including the screened 195). A 750-row holdout leaves 274 before validation or deduplication. No fresh eight-category benchmark is possible locally. The 27 blinded rows are a subset. AI answers are excluded. The repository's 16 authored regression cases (two per class) are test code only. Six unlabelled demo prompts are excluded.

External counts are historical aggregates only. No raw external CSVs found. Licences as recorded in experiments/NOTICE.txt and benchmarks/grouped.json. Do not add overlapping targets or treat proxy mappings as independent labels.

- Tobi Bueck customer-support-tickets, CC BY-NC 4.0. Of 48,587 source rows, 18,825 have usable priority labels (7,196 high, 7,770 medium, 3,859 low). The category subset uses queue and tag heuristics. Bitext customer support, CDLA-Sharing-1.0, contributed 8,834 selected intent mappings across two earlier partitions. Both sources need provenance and overlap checks.
- Kaggle suraj520/customer-support-ticket-dataset v1, CC0. 8,469 raw, 8,228 usable native types (1,702 refund requests, 1,691 technical issues, 1,599 product inquiries, 1,600 billing inquiries, 1,636 cancellation requests). Separate priority target on 8,238 rows (4,115 high, 2,128 medium, 1,995 low). No approved eight-class mapping.
- Kaggle albertobircoci/support-ticket-priority-dataset-50k v1, CC0. Structured priority only (7,500 high, 17,500 medium, 25,000 low).

Resume and inventory commands from the project root on this workstation

```sh
git branch --show-current
git status
git stash list
git log --oneline -20
git ls-files data benchmarks experiments
find .. -type d \( -name node_modules -o -name .git -o -name .venv -o -name dist \) -prune -o -type f \( -name '*.csv' -o -name '*.parquet' -o -name '*.zip' -o -name '*.jsonl' -o -name '*.json' -o -name '*.gz' \) -print
shasum -a 256 ../*/data/test-tickets.json
python3 ml/audit.py
python3 - <<'PY'
import json
from collections import Counter
def read(name):
    with open(name+'.json') as f:
        return json.load(f)
rows=read('data/test-tickets')
print(len(set(x['id'] for x in rows)), Counter(x['expectedCategory'] for x in rows), [x['id'] for x in rows if not (x.get('description') or '').strip()])
print(Counter(x['expected'] for x in read('benchmarks/hybrid-regression')['cases']))
n=read('benchmarks/noncommercial')
s=n['augmented']['supplement']
print(n['usable']+sum(n['excluded'].values()), n['urgency']['counts'], n['categories']['counts'], s['added'])
print({k:v['support'] for k,v in s['challenge'].items() if isinstance(v,dict)})
g=read('benchmarks/grouped')['grouped']
for k in ['tickets','impact']:
    print(g[k]['ref'],g[k]['license'],g[k]['raw'])
for task in [g['tickets']['ticket_type'],g['tickets']['priority'],g['impact']]:
    print(task['n'],task['classes'])
PY
npm test
.venv/bin/python -m pytest -q ml
.venv/bin/python -m unittest discover -s experiments/kaggle
.venv/bin/python -m unittest discover -s benchmarks -p 'test_score_review.py'
npm run build --prefix web
python3 checks/claims.py
.venv/bin/python checks/verify_blind.py
docker info --format '{{.ServerVersion}}'
```

Local results were 15 Node, 7 Pytest (one warning), 4 Kaggle and 3 dummy scoring tests passed. Dashboard built, claims and 27 blinded records verified. Docker socket missing. Integration and browser suites were not rerun locally. Existing [four CI jobs](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50497772460) passed at 613a48f. Next action is the data decision above.

### 20 December · five-category decision · base c77a0af (GitHub e865836)

- [x] Inventory decision superseded by C + B. No external data. Approved free CI and isolated model artifacts. Direct HTTPS push lacked authentication, so GitHub connector commits have different IDs. Compare tree hashes.
- [x] Frozen split. Ran the resume commands above. All 29 local tests, claims, blind checks and frontend build passed. Docker socket absent. Ran `.venv/bin/python -m experiments.five.split` then `.venv/bin/python -m pytest -q ml` (9 passed, one warning). From 1,024 complete tickets, zero identical normalized bodies, two near-copy links, zero conflicting labels. Excluded two IDs from assignment only. Across 934 groups, 622/100/300, no detected split or CV crossover. See experiments/five/README.md and frozen/manifest.json.
- [x] Checked unsupported classes in ml/test_api.py, ml/api.py, services/prediction.js and services/router.js. Hints force review, unrecognised wording can escape. No eight-class claim.
- [ ] Next fit clean base weights, select on validation alone, score once and report development-only CV. New label changes remain unapproved. Independent humans pending.

20 December · fa886a6 (GitHub d4e9945). Locked the candidate recipe in experiments/five/README.md. Ran `.venv/bin/python -m pytest -q ml` (10 passed, one warning). Next run `OMP_NUM_THREADS=2 HF_HUB_DISABLE_XET=1 python -u -m experiments.five.fit fit` on free CPU CI using .github/workflows/five.yml, then check selection.json and the candidate digest before scoring. No external datasets or test performance inspected.

20 December · 61e03a6 (GitHub 89da205). CI 50526120172 passed. Fit started in 50526120278. Ran `.venv/bin/python -m experiments.five.audit` and `grep -c '^## ' private-feedback/training-audit.md` (250, 50 per category, training only). The ignored sample includes five General Inquiry boundary cases listed in the split card. Guidance proposed, no label edits. Added isolated batch predictions and grouped bootstrap scoring with dummy tests. `.venv/bin/python -m pytest -q ml` passed 11 with one warning. Next verify candidate selection and submit one scoring workflow. Commands are in .github/workflows/five.yml.

- [x] Candidate fit 50526120278 at GitHub 89da205 succeeded. Validation n=100 selected epoch 3, 94.00% accuracy, 93.97% macro F1, ECE 0.037382, cutoff 0.70. Weights SHA-256 6e704fd76bcbe83e2b29791cbc341fd191d0b5b58d00aafdffd203d143aef30b. Temporary five-candidate artifact only. Owner approved guidance only, labels frozen.
- [ ] Test once via `python -m experiments.five.predict base`, Qwen parts 0–3 in separate CPU jobs, then `python -m experiments.five.score`. Five CV jobs follow scoring with `python -m experiments.five.fit K` for K=0..4. See workflow for exact runtime configuration. Local `.venv/bin/python -m pytest -q ml` passed 14 including dummy-only blind export format, agreement, prediction alignment, bootstrap and audit isolation. Blind form generation awaits the route mask.

20 December · 285b99c (GitHub f0b0073). 50526525608 preserved locked-base. Qwen 0, 1 and 2 failed the zero-VRAM assertion on preload before reading test tickets. Part 3 was still running. No scores read, no tuning. Resume only 0–2 with num_gpu=0 at warmup and generation and verify CPU after each call. The scorer requires all IDs plus matching digests and reuses the earlier completed artifacts. Ran `.venv/bin/python -m pytest -q ml` (14 passed) and parsed YAML using Ruby. Owner approved reviewer tags for all eight product categories, outside the five-class evaluation.

20 December · a9632cb (GitHub 84b8054). CPU retries in 50526818308. Independent product task, approved taxonomy stored once in web/taxonomy.json. Added nullable review and ticket tags, pair validation, filter and feedback preservation. Compose starts the API with `node scripts/migrate.js --tags-only`. Rollback db/rollback/007_subcategories.sql refuses populated tags. Only disposable PGlite exercised here. Ran `npm test` (16 passed, including migration up twice, down, reapply, invalid pairs and rollback guard), `.venv/bin/python -m pytest -q ml` (15 passed, one warning) and `git diff --check`. Next run Supertest in CI, add review controls, breakdown and browser test. No human labels or subcategory model.

20 December · e07d650 (GitHub 7029a5e). Qwen part 3 and locked-base succeeded on the first attempt, retries running for 0–2. Dashboard uses web/taxonomy.json for optional selection and a paired queue filter. Changing category clears a stale tag and Undo preserves the draft. Analytics counts current tagged human-reviewed tickets across accessible pages. Ran `npm run build --prefix web`, `node --check checks/browser.cjs` and `git diff --check`. Next verify the expanded Playwright flow in free CI. No production data queried.

20 December · 48e09ff (GitHub 1ded716). Job 155904773744 reported 6 passed and 1 failed. The new Supertest case registered after the existing test deliberately exhausted the authentication quota. Moved the quota test to the end without changing any assertions or limits. Documented the optional fields in OpenAPI. `node --check checks/http.spec.js`, `python3 -m json.tool ops/openapi.json >/dev/null`, `npm test` and `git diff --check` passed. Next verify the HTTP suite on a fresh CI server.

20 December · GitHub bdcc1b1. All four standard jobs passed in 50527237777 including expanded Supertest and Playwright. Added node scripts/tag-counts.js for an authorized application database, counting the latest review per ticket. npm test passed 16 including correction replacement on the Mac. Ran node -e "console.log(require('./data/test-tickets.json').filter(t=>t.subcategory!=null).length,Object.values(require('./web/taxonomy.json')).flatMap(Object.keys).length)" (0 tagged rows, 28 options). No live database read or training. Mac connection lost after local 5c9c8a3. Continued on GitHub from bdcc1b1 with the tag count changes reproduced through the connector.

- [x] Locked inference and scoring. 50526525608 supplied base and part 3. Jobs 0–2 in 50526818308 passed the explicit CPU guard. Score job 155906191882 joined 300 distinct IDs and verified matching Qwen digests. Saved REPORT and ROUTES from its log and VALIDATION from job 155902036274. DistilBERT 271/300, automatic 249/264 at 264/300 coverage, combined suggestions 275/300. Lower base and automatic accuracy than earlier screening. No human decisions. Run python -m experiments.five.review benchmarks/five/routes.txt for the separate 136-case form. Next verify the blind artifact and CV outputs.

20 December · GitHub bede33b. The latest five-class decision replaces the earlier eight-class data gate. Standard jobs 50527646446 all passed, including 16 Node, 7 Jest/Supertest, ML, dashboard, container and Playwright checks.

- [x] C · locked five-category holdout, selection, baselines, Qwen and 2,000 paired cluster resamples. See benchmarks/five/README.md for commands, intervals, lower results and exclusions. 300 test cases across 277 groups, 36 deferred. A new internal split is not independent production data.
- [x] B · supporting CV 50526818308, job 155907731977. Commands in .github/workflows/five.yml. Across 722 development tickets only, accuracy 89.77% ± 4.21 pp and macro F1 89.58% ± 4.29 pp (sample SD). No threshold tuned in the folds.
- [x] Unsupported categories and optional tags verified. Latest tag per ticket only. Zero tagged fixture examples across 28 options. No subcategory training.
- [x] Form 50527646417 passed. Run python -m experiments.five.review benchmarks/five/routes.txt and share only the HTML. Two reviewers still needed. Run python -m experiments.five.review benchmarks/five/routes.txt private-feedback/a.json private-feedback/b.json only after verifying independent provenance.
- [x] Updated README, model card, interview guide and resume draft. Added python checks/claims.py assertions for the new metrics and CV. Next verify final CI and review the PR against feature/frontend-upgrade. No merge, tag or deployment. Option A remains separate and subject to prior licence, source and label mapping approval.

## Merge preflight · 20 December 2026

Base abc0d1b. PR #1 at 613a48f and PR #2 at abc0d1b passed all four PR checks in 50497772460 and 50528079673. Local history diverged so use isolated checkouts of the remote heads. Expanded the existing Gitleaks job to both branches. Require a complete checkout and both refs before git --redact --log-opts=--all and dir --redact. No local Docker socket. Next verify scan and resolve fixture provenance. No merge or release yet.

20 December · 630d419. PR #1 clarification head 4b6aa7d. Verified original fixture SHA, 1,025 IDs, 1,024 complete rows, 8 JSON benchmark reports, 8 ID-only files and 300 binary route decisions with python3 checks/data_card.py. Ran python3 checks/claims.py and python -m pytest -q ml on both worktrees (7 and 15 tests passed, one warning each). Owner confirmed all three contact-like references are fictional and granted MIT explicitly. No full-text replacement needed. Final v2 notes include the weights, split manifest, split digests and CV evidence. Priorities are release approval, exact-head Gitleaks and four green PR jobs before any merge.

20 December · 6bc4348. Gitleaks job 155917747459 verified 4b6aa7d and 6bc4348 with 93 commits and directory scan clean. git diff --check passed. Local git merge-tree --write-tree 4b6aa7d 6bc4348 matched the candidate tree. No merge performed. Owner approved distilbert-v2 as a prerelease tagged specifically at 89da205. Verified notes digest with shasum -a 256 DISTILBERT_V2.md and all nine manifest/split digests. Publish only artifact 17325775060 after both archive and weights verify, then verify the release download. No changes to v1. Next verify publication, updated Gitleaks and both PR checks.
