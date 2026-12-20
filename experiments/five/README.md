# Five-category candidate · split card

Only data/test-tickets.json, a partly synthetic internal fixture. This is a fresh grouped partition of previously studied data. It cannot measure performance on a new population. The earlier 195-ticket evaluation and distilbert-v1 remain separate. Never initialize this candidate from the released weights.

| Category | Train | Validation | Test |
|---|---:|---:|---:|
| Account Access & Security |125|20|60|
| Billing & Payments |123|20|60|
| Feature Request |125|20|60|
| General Inquiry |124|20|60|
| Technical Support |125|20|60|
| Total |622|100|300|

Run `python -m experiments.five.split` to verify the frozen files and `python -m pytest -q ml/test_five.py` to check isolation. The existing cleaner normalizes Unicode, case, whitespace, contractions, URLs, emails and identifiers. No exact normalized body duplicates among 1,024 complete records. Group bodies or combined text at word-trigram Jaccard ≥0.80, transitively. Keep the first sorted ID per duplicate component. Both links agree on Billing & Payments. See frozen/manifest.json for omitted IDs, source and split SHA-256s. No source records or labels changed.

Also connect equal normalized titles or first ten body words before allocating whole groups (934 total). Seed 42, largest groups first, random assignment weighted by remaining per-class quota. Seed 43 partitions the 722 development records into five stratified group folds. The test set stays outside cross-validation. Grouping protects against these definitions of overlap, not every semantic paraphrase.

## Three unsupported classes

Shipping & Delivery, Returns & Exchanges and Privacy & Data have zero training examples. In ml/api.py a match in ml/review_rules.json vetoes automatic routing even at high confidence. With Ollama, Qwen3:4B offers a suggestion. Otherwise the rule supplies a manual hint. services/prediction.js and services/router.js keep both review providers at zero confidence and in the manual queue. Unmatched wording can still be confidently misrouted to a trained class. The rule and mocked Qwen tests in ml/test_api.py check behavior only. There is no eight-class accuracy estimate.

## Locked before fitting

Start from the public uncased base at the revision in fit.py. Same seed, AdamW learning rate 3e-5, 16 per batch, 128 tokens, clipping at 1.0, three epochs. Choose highest validation macro F1 (earliest tie). For the selected epoch, scan thresholds 0.70–1.00 by 0.01 after review hints. Maximize coverage subject to 95% empirical accuracy and ≥30 decisions (lowest cutoff on ties). Otherwise use 1.01 to defer all. This is a selection target with sampling uncertainty. Report top-label validation reliability in ten equal-width bins and count-weighted absolute calibration error. No test-driven adjustment. For five-fold CV, independently train the fixed three-epoch base recipe without any confidence cutoff or epoch search. Report unweighted mean and sample SD across folds.

## Training audit and approved guidance

Run `python -m experiments.five.audit` once to create a private sample of 50 training examples per class (seed 42). It never samples validation or test. Approved for future reviewer guidance only. No label edits or new mapping applied.

- Technical Support covers failures of existing product functionality outside access and payment issues.
- Billing & Payments covers prices, invoices, charges, subscriptions and financial refunds.
- Account Access & Security covers authentication, permissions, account ownership transfer and suspected compromise.
- Feature Request covers a request to add or change product behaviour.
- General Inquiry covers information and policy questions without a more specific requested action.
- Shipping & Delivery covers physical shipment status, timing or address changes.
- Returns & Exchanges covers sending physical goods back or replacing them.
- Privacy & Data covers personal data rights, deletion, export and withdrawal of consent.

For ambiguity, flag marketing opt-outs versus ordinary notification settings, ownership transfer versus data portability, a refund versus physically returning an item, and a missing feature versus an advertised feature that broke. The last three classes are product context only, outside this experiment.

## Test protocol

Score the selected candidate once. Fit majority and word unigram/bigram TF-IDF logistic regression baselines only on the same 622 training rows. Also run the existing Qwen prompt on every test ticket without sending reference labels. Preserve its eight product choices and score out-of-scope suggestions as incorrect. The combined suggestion uses the classifier on automatic cases and Qwen on deferred cases. It is a simulation of suggestions, never a human decision. Record warm HTTP wall time per ticket excluding model preload on four Linux CPU runners. DistilBERT alone is the headline model. Use 2,000 paired cluster bootstrap draws (seed 42), nearest-rank 2.5th and 97.5th percentiles, omitting empty conditional buckets and recording valid draws. The five-class macro F1 gives zero for undefined class F1. These intervals condition on the fitted candidate and this fixture.

The training-only sample includes General Inquiry cases test_0934, test_0854 and test_0958 asking about erasure, test_0898 asking to unsubscribe, and test_0901 asking about custom development. This illustrates the mismatch between the legacy catch-all and the product taxonomy. These are examples for inspection, not reclassifications.

## Blind main-category review

Keep separate from the earlier 27. Save the 300-bit ROUTES line from the score job (digits only) to private-feedback/routes.txt. Run `python -m experiments.five.review private-feedback/routes.txt`. Share only five-review.html with the reviewers. Each gets the same shuffled sample of up to 100 cases per route, seed 42. Compare independent unedited human exports with `python -m experiments.five.review private-feedback/routes.txt private-feedback/a.json private-feedback/b.json`. One export also works. Agreement is exact-match percentage and Cohen’s kappa. Each mismatch counts once, with separate reviewer scores against the frozen fixture and no adjudication by AI. The sample mix differs from routing prevalence. Never report pooled sample accuracy as overall system accuracy.

> Could you spend 15–30 minutes independently sorting these tickets? Open the HTML offline, choose one main category from the text alone and work without AI or discussion. Take longer if needed. Save at the end and return reviews.json unedited. Please flag any issues separately.
