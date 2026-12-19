# Triage review candidate · 19 December 2026

This is an untagged feature branch for review. No deployment or merge is included.

## Workflow

The AI profile offers ML-first triage with confidence-based routing and LLM-assisted human review. A PostgreSQL insert precedes asynchronous BullMQ classification. Agents can inspect routing evidence, correct a category, cancel a queued save and inspect the recorded decision. Customers receive Socket.IO change notices. The default demo uses rules. Setup and screenshots are in the [README](README.md).

## Model identity

- Existing artifact [distilbert-v1](https://github.com/sahilsharma6162/triage-ticketing-system/releases/tag/distilbert-v1)
- Training commit `177c519c98724f7b7026bc3dee1f8f1d4295280a`
- Archive SHA-256 `e8d7e51933eacf294ffa4d160090808b42e05aca24ab4be81ded8aa7a5354982`
- Weights SHA-256 `30b4de7d473a303a4e1d2f4d87979f4c6c83f10d7a1737ed92ec2aa2c5681c8c`
- [Training data, configuration and replay](MODEL_CARD.md)

## Evidence

| Check | Recorded result |
|---|---|
| Five-category holdout, 200 repository tickets | 90.50% accuracy and 90.32% macro F1 |
| [Screened automatic subset](benchmarks/hybrid.md) | 159/168 correct, 94.64% accuracy at 86.15% coverage of 195 |
| Same 195 tickets before human review | DistilBERT 90.77%, hybrid suggestions 89.23% |
| [Separate priority estimator](benchmarks/generalization.md) | 87.16% accuracy across 50,000 incidents with companies held out |
| [Reference k6 bursts](README.md#benchmark-results) | 100/100 accepted per run, submission p95 163.74 ms on Linux CI and 65.97 ms on Mac M4 |
| [Fresh checkout](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50492956048/job/155799460316) | 100/100 accepted, submission p95 120.82 ms on a separate Linux run |
| [Warm Linux inference](README.md#background-inference-latency) | Median/p95 of 22.60/39.74 ms for 48 DistilBERT calls and 1,962.47/2,159.42 ms for 24 Qwen HTTP calls |

## Final verification

At 89a45d5, [standard CI](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50493508435) and [all desk checks](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50493508551) passed. Two 100-user submission bursts accepted 100/100 each. The standard run recorded 120 ms p95 and the clean checkout recorded 133.08 ms p95, slower than the earlier clean checkout. A repeat of the warm inference benchmark also slowed to 24.99/43.04 ms median/p95 across 48 DistilBERT calls and 2,340.55/2,549.09 ms across 24 Qwen HTTP calls.

## Review limits

The fixture contains generated text, and screening followed training. The routing thresholds are provisional. Qwen supplies suggestions only. Independent human outcomes are absent for the 27 deferred cases. No end-to-end accuracy is claimed. The bursts timed submission through HTTP acceptance and used a shared login. Sequential synthetic inference timings exclude queue wait and cannot predict Mac CPU latency. The system has no production traffic evidence. See the [audit](SECURITY_AUDIT.md) and [verification record](PROGRESS.md).

To review, try the [150-second walkthrough](benchmarks/demo.md), check a stale edit and confirm that Undo leaves no feedback before a final save. Keep the human evaluation separate from the demo.
