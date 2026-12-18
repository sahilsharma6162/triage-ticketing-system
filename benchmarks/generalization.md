# Generalization and model selection

[Grouped evaluation](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50321434587) · [Frozen checkpoint check](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50321670074) · [Final fit and coefficients](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50321964697) · [Metrics and split sizes](grouped.json)

## Which data fits which decision?

| Input at decision time | Evaluation | Decision |
|---|---|---|
| Relay subject and message | Frozen DistilBERT, five categories, 177 correct out of 195 screened tickets, 90.59% macro F1 | Keep existing classifier |
| Kaggle customer ticket subject and message | Five native ticket types, 18.49% macro F1 vs 19.83% shuffled. Three priorities, 30.05% vs 30.87% shuffled | Exclude from training the deployed models |
| Six measured incident attributes | Three priorities, 85.32% macro F1, 87.16% accuracy and 87.47% high-priority recall across held-out companies | Staff-only second opinion |

The two Kaggle sources have different targets and input contracts. They are never concatenated. Both version 1 archives were checked against Kaggle CC0 metadata and file fingerprints. See [customer tickets](https://www.kaggle.com/datasets/suraj520/customer-support-ticket-dataset) and [incident priority](https://www.kaggle.com/datasets/albertobircoci/support-ticket-priority-dataset-50k). Only aggregates, coefficient arrays and synthetic reference vectors are committed.

## Text evaluation

Normalize Unicode and whitespace, replace common identifiers, preserve negation and short error codes. These transformations are for grouping and baseline experiments. The frozen model receives the original input representation. Exact subject-body pairs with conflicting targets are excluded per task. Critical maps to high. Customer identity, resolution, answer and post-resolution fields are excluded. Cleaning is not a guarantee of anonymization.

Group equal normalized bodies, common ten-token openings and near copies with at least 80% word-trigram Jaccard similarity, joining transitive matches. Relay also groups equal normalized subjects. Of 1,024 Relay rows, 934 groups remain. Five of 200 original test examples shared a group with training and were excluded without changing the model or cutoff. At 0.90, 174 of the remaining 195 would auto-route, 165 correctly. This is a post-hoc sensitivity analysis on partly generated examples. Independent labels remain necessary.

The 8,469 Kaggle records yielded 8,316 unique normalized pairs. Excluding conflicting pairs left 8,228 type examples and 8,238 priority examples. Only 16 connected groups remained for either task. Shared openings can link unrelated messages, so these highly uneven folds are a stress test. The earlier description-only random split also failed to beat majority accuracy. There is no reliable evidence to replace Relay's text model with these labels.

## Incident model

We require a company ID, unique ticket ID, known label, finite nonnegative counts and durations, an error percentage from 0 to 100 and three binary flags. Duplicate IDs are collapsed and conflicting IDs rejected. The only predictors are affected customer count, error percentage, downtime, payment impact, security incident and data loss. Company, ticket ID, priority encoding and customer tier are never predictors.

Five folds each hold out five of 25 companies. All 50,000 examples receive one out-of-fold prediction. Feature scaling, class balancing and fitting occur inside the training folds. The class-balanced logistic model uses log counts, capped values and fixed thresholds. Fold macro F1 ranged from 82.02% to 88.48%. Pooled accuracy was 87.16% against a 50% majority baseline. Shuffled-label macro F1 was 35.93%. This is exploratory grouped validation on a synthetic source, without a subsequent independent external test. It does not measure text-based urgency or full-system performance.

After evaluation the estimator was refit on all 50,000 records. Five numerical fixtures test the JavaScript implementation against Python. The optional staff form requires explicit responses. Security incidents, data loss and measurements above observed bounds get a manual-review message. The guardrails change behavior relative to the raw estimator. No estimate writes to the database or changes an SLA.

## Reproduction

Run python -m unittest discover -s experiments/kaggle, then python experiments/kaggle/generalize.py with Python 3.11 and scikit-learn 1.7.2. The separate recheck.py requires the original saved weights in models/. The temporary artifact expires after seven days. Reproducing the historical score requires those exact weights. See the repository README for rebuilding a new checkpoint.

## December 18 replication

The [fresh grouped run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332755915/job/155264492594) scored 43,581 of 50,000 incidents correctly across 25 companies (87.162% accuracy, 85.3252% macro F1). The historical output in grouped.json reports 43,582 correct and 85.3239% macro F1. Accuracy rounds to 87.16% in both runs. The cause of the one-count difference is unresolved. The deployed estimator was left unchanged. The repeat used scikit-learn 1.7.2, NumPy 2.4.6, SciPy 1.17.1 and two OpenBLAS threads.
