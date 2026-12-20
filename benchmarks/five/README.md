# Five-category candidate · 20 December 2026

The new candidate got 271 of 300 tickets right. It sent 36 to review. Qwen suggested the fixture label on 26 of those, four more than DistilBERT. The earlier comparison went the other way. The product keeps Qwen advisory and requires a person to decide. No human end-to-end estimate is available.

| Metric | Earlier evaluation · 195 tickets | New candidate · 300 tickets (95% CI) | Change |
|---|---|---|---|
| DistilBERT accuracy | 177/195 · 90.77% | 271/300 · 90.33% (86.39%–93.75%) | 0.44 pp lower |
| DistilBERT macro F1 | 90.59% | 90.28% (86.34%–93.56%) | 0.31 pp lower |
| Automatic accuracy at coverage | 159/168 · 94.64% at 86.15% | 249/264 · 94.32% (91.42%–96.99%) at 88.00% (83.89%–91.88%) | Accuracy 0.32 pp lower, coverage 1.85 pp higher |
| DistilBERT on deferred tickets | 18/27 · 66.67% | 22/36 · 61.11% (43.33%–79.17%) | 5.56 pp lower |
| Qwen on deferred tickets | 15/27 · 55.56% | 26/36 · 72.22% (55.00%–86.84%) | 16.67 pp higher |
| Automatic decisions plus Qwen suggestions | 174/195 · 89.23% | 275/300 · 91.67% (88.16%–94.75%) | 2.44 pp higher |

Changes use unrounded rates, in percentage points. These are different samples from the same partly synthetic fixture, with a smaller training set and a different routing policy. Differences are descriptive. The earlier release's original 200-ticket holdout remains separate. Compared with its original 90.50% accuracy and 90.32% macro F1, this candidate is also lower on both measures. No model was promoted.

## Same 300 cases, 277 template groups

| Prediction source | Accuracy (95% CI) | Five-class macro F1 (95% CI) |
|---|---|---|
| Majority | 20.00% (15.31%–25.32%) | 6.67% (5.31%–8.08%) |
| TF-IDF and logistic regression | 88.67% (84.90%–92.41%) | 88.63% (84.81%–92.28%) |
| DistilBERT | 90.33% (86.39%–93.75%) | 90.28% (86.34%–93.56%) |
| Qwen3:4B alone | 81.67% (76.24%–86.38%) | 82.22% (76.76%–86.73%) |
| Automatic decisions plus deferred suggestions | 91.67% (88.16%–94.75%) | 92.42% (88.91%–95.26%) |

Qwen could suggest all eight product categories. An out-of-scope suggestion is an error. Macro F1 averages the five reference classes only. Intervals are percentile estimates from 2,000 paired resamples of whole test groups with replacement, seed 42. They describe sampling variation conditional on this trained model and fixture. They do not cover training randomness, past exposure to this corpus or distribution shift.

## DistilBERT by class

| Category · 60 references each | Precision (95% CI) | Recall (95% CI) | F1 (95% CI) |
|---|---|---|---|
| Account Access & Security | 77.03% (65.93%–87.34%) | 95.00% (88.89%–100.00%) | 85.07% (77.06%–91.74%) |
| Billing & Payments | 93.22% (85.71%–98.59%) | 91.67% (83.72%–98.18%) | 92.44% (86.87%–96.97%) |
| Feature Request | 96.61% (91.07%–100.00%) | 95.00% (88.46%–100.00%) | 95.80% (91.47%–99.08%) |
| General Inquiry | 93.55% (86.76%–98.53%) | 96.67% (90.91%–100.00%) | 95.08% (90.38%–98.46%) |
| Technical Support | 95.65% (88.89%–100.00%) | 73.33% (60.00%–85.29%) | 83.02% (73.33%–90.72%) |

### Confusion matrix

Rows are references. Columns are predictions. Of the 16 missed Technical Support tickets, 13 went to Account Access & Security. This is the largest error pattern. No tuning followed inspection.

| Reference | Account | Billing | Feature | General | Technical |
|---|---:|---:|---:|---:|---:|
| Account Access & Security | 57 | 0 | 0 | 2 | 1 |
| Billing & Payments | 3 | 55 | 0 | 2 | 0 |
| Feature Request | 0 | 2 | 57 | 0 | 1 |
| General Inquiry | 1 | 1 | 0 | 58 | 0 |
| Technical Support | 13 | 1 | 2 | 0 | 44 |

## Validation reliability

The 100 validation cases selected epoch 3 by macro F1. Among cutoffs meeting 95% observed validation accuracy with ≥30 automatic tickets, 0.70 maximized coverage after review hints. The observed automatic accuracy on the test set fell short of that target. Deployment defaults remain unchanged.

Ten equal-width bins produced top-label ECE 0.03738. The nonempty bins below give the reliability curve. Sparse bins limit the strength of calibration claims.

| Confidence band | Tickets | Mean confidence | Observed accuracy |
|---|---:|---:|---:|
| 40–50% | 2 | 48.19% | 50.00% |
| 50–60% | 1 | 57.44% | 100.00% |
| 60–70% | 3 | 66.23% | 66.67% |
| 70–80% | 3 | 76.10% | 100.00% |
| 80–90% | 12 | 84.60% | 83.33% |
| 90–100% | 79 | 94.44% | 97.47% |

## Qwen latency

After preload on four Linux Docker CPU runners, 300 Qwen requests took 3131.73 ms median and 4228.80 ms p95. These are individual HTTP prediction calls. They exclude queue delay and ticket submission. Docker on the Mac uses CPU, but these timings are Linux measurements. Three runners failed the zero-VRAM assertion before prediction and were retried with explicit CPU settings. The fourth and all DistilBERT outputs were reused. Model digest 359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7.

[Split card](../../experiments/five/README.md) · [Training](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526120278) · [Initial prediction jobs](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526525608) · [Locked scoring and CV](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526818308) · [Aggregate results](report.json) · [Validation](selection.json)

## Supporting cross-validation · 722 development tickets only

Mean across five folds ± sample standard deviation in percentage points. Accuracy **89.77% ± 4.21 pp** and macro F1 **89.58% ± 4.29 pp**. All folds start independently from the same pinned base, use three epochs and score the raw classifier. There is no threshold search or routing metric in this comparison. Fold variation is sizeable. Keep it separate from the 300-case result.

| Fold | Cases | Accuracy | Macro F1 |
|---|---:|---:|---:|
| 0 | 145 | 86.21% | 85.93% |
| 1 | 145 | 85.52% | 85.26% |
| 2 | 145 | 91.72% | 91.45% |
| 3 | 144 | 89.58% | 89.51% |
| 4 | 143 | 95.80% | 95.75% |

[Per-fold results](folds.json) · [Summary job](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526818308/job/155907731977)

## Reproduction and review

The [workflow](../../.github/workflows/five.yml) records the package versions, Docker setup, digest assertions and commands. Keep the original prediction artifacts immutable. Verify the published experiment without running a second test pass.

```sh
python -m experiments.five.split
python -m pytest -q ml
python checks/claims.py
python -m experiments.five.review benchmarks/five/routes.txt
```

For an independent reproduction only, use an isolated checkout with Python 3.11 and the training environment from the five-candidate artifact. Never use distilbert-v1 as initialization. The following commands document the completed run. Run each Qwen part with its own CPU Ollama service preloaded as in the workflow. The scorer requires all five prediction files in the same checkout.

```sh
export OMP_NUM_THREADS=2 HF_HUB_DISABLE_XET=1 PYTHONPATH=ml
python -u -m experiments.five.fit fit
HF_HUB_OFFLINE=1 python -m experiments.five.predict base
export OLLAMA_URL=http://127.0.0.1:11434 OLLAMA_MODEL=qwen3:4b MODEL_DIR=/tmp/empty-model-dir
for part in 0 1 2 3; do python -m experiments.five.predict "$part"; done
python -m experiments.five.score
for fold in 0 1 2 3 4; do python -u -m experiments.five.fit "$fold"; done
```

The [blind form](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50527646417/artifacts/17325173333) includes all 36 review cases and 100 automatic cases. Share only the extracted HTML. It contains neither route assignments nor predictions. Keep exported JSON private. [Reviewer invitation and scoring instructions](../../experiments/five/README.md#blind-main-category-review) describe the two-person protocol. With genuine independent exports only, run `python -m experiments.five.review benchmarks/five/routes.txt private-feedback/a.json private-feedback/b.json`. The review sample deliberately oversamples deferred cases. No independent human outcomes have been collected.
