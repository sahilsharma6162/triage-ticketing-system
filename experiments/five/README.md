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
