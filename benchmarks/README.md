# Evaluation record

## Category classification

[Model run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50312667478) · [Per-class metrics](distilbert.json) · [Baseline implementation](../scripts/baseline.js)

The input file is data/test-tickets.json with SHA-256 digest `3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9`. Of 1,025 examples, test_1008 has no description. Both experiments exclude it.

The training script groups matching titles by hashing the lowercased, trimmed UTF-8 title with SHA-256. Interpret the first four bytes as a big-endian unsigned integer. A remainder of zero modulo five selects a holdout example. This produces 824 training examples and 200 holdout examples. The evaluation uses the highest scoring category for every example, including uncertain cases.

| Classifier | Correct | Accuracy | Macro F1 |
|---|---:|---:|---:|
| TF-IDF nearest centroid | 176 | 88.00% | 87.72% |
| DistilBERT | 181 | 90.50% | 90.32% |

The difference is five additional correct predictions and 2.60 percentage points of macro F1. The separate five-fold TF-IDF benchmark uses all 1,024 examples and yields 85.63% macro F1. These results come from different evaluation protocols.

| Category | Correct / actual | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| Account Access & Security | 37 / 40 | 77.08% | 92.50% | 84.09% |
| Billing & Payments | 38 / 39 | 95.00% | 97.44% | 96.20% |
| Feature Request | 35 / 36 | 92.11% | 97.22% | 94.59% |
| General Inquiry | 43 / 47 | 100.00% | 91.49% | 95.56% |
| Technical Support | 28 / 38 | 90.32% | 73.68% | 81.16% |

Technical Support accounted for 10 of 19 misses. Account Access & Security received 11 false positives. The aggregate report cannot identify which category pairs were confused. Collect more independently labeled examples before changing the routing threshold.

The fixture includes generated examples. Similar wording across groups may inflate scores. No customer outcomes or real-world labor savings were measured. The model was trained with distilbert-base-uncased for three epochs, 16 examples per batch, 128 tokens per example and AdamW at 0.00003. It does not learn urgency. The holdout does not test Qwen, authorization, queue performance or the three additional review labels.

## Systems checks

[Compose and k6](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50313240275/job/155196617263) · [Browser workflow](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50314520293/job/155201029073)

The original k6 test used a shared authenticated customer session, 10 virtual users, a one-second pause between submissions and a 10-second test window. On the disposable CI runner all 100 submissions returned 202. The tagged HTTP latency distribution for submission alone had a median of 9.81 ms and p95 of 64.03 ms. The database check then found no pending rows. No production traffic was used.

Tests also replay 41 batches against embedded PostgreSQL and exercise simultaneous requests using PostgreSQL 16 in CI. Only the batch endpoint currently supports client-supplied idempotency keys. Exactly-once inference is not guaranteed.

The browser workflow exercises an isolated staff session and a 390 × 844 customer viewport. It submits a ticket, reviews its classification, changes its state and verifies that the customer sees the update without refreshing the browser. It also checks for horizontal overflow at that viewport.

### Combined rerun

[Combined run on 8acee1e](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50314808930/job/155202011664)

| Workload | Accepted | Submission median | Submission p95 |
|---|---:|---:|---:|
| 10 virtual users for 10 seconds | 100/100 | 3.04 ms | 45.09 ms |
| 100 virtual users sharing 100 iterations | 100/100 | 93.17 ms | 147.14 ms |

The two workloads ran sequentially with separate shared sessions. PostgreSQL recorded at least 200 tickets with no pending rows after a five-second drain period. Short CI runs vary with runner load. The burst does not demonstrate sustained throughput, 100 independent logins or model inference latency.

## Optional retraining with approved examples

Keep feedback in the ignored private-feedback/ directory. Only use manually de-identified examples authorized for training. This helper does not remove personal information. Never export unreviewed customer text into the repository.

Each entry of approved.json needs title, description, expectedCategory and a boolean approvedForTraining set to true. The helper skips unsupported classes, duplicates by normalized title or description and any new example assigned to the reserved test fold. It preserves the original holdout for regression comparisons. Collect a separate test set before treating model improvements as independent validation.

```sh
python ml/prepare_feedback.py data/test-tickets.json private-feedback/approved.json private-feedback/candidate.json
python ml/train.py private-feedback/candidate.json private-feedback/candidate-model
```

Compare the candidate's per-class recall and macro F1 with the stored baseline and review errors before replacing weights. No automatic deployment or background training runs from user tickets.

## Inference smoke tests

[Real inference run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50314808954/job/155202012406)

FastAPI loaded the saved DistilBERT artifact and identified a double charge as Billing & Payments. The separate Ollama check tested Qwen3 4B on billing, sign-in and delivery. The first prompt incorrectly categorized the double-payment example as account access. After adding category definitions and a structured response, the revised prompt passed all three cases. These are regression cases used during prompt development. They do not measure Qwen accuracy. All three suggestions still require human confirmation.
