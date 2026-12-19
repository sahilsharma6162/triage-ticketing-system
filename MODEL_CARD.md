# Triage five-category DistilBERT

[Training run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50312667478) on feature/placement-triage at `177c519c98724f7b7026bc3dee1f8f1d4295280a`. Artifact 17232878213, distilbert-five-labels.zip, 247037151 bytes. GitHub reports archive SHA-256 `e8d7e51933eacf294ffa4d160090808b42e05aca24ab4be81ded8aa7a5354982`. Local download verified with shasum and unzip. The model.safetensors SHA-256 is `30b4de7d473a303a4e1d2f4d87979f4c6c83f10d7a1737ed92ec2aa2c5681c8c`. Config records Transformers 4.57.6.

## Data and training

Repository fixture `data/test-tickets.json`, Git blob `a32987da72d26bb81467ccd3a6cd5c71ac3e78eb`, SHA-256 `3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9`. Of 1,025 partly synthetic tickets, 1,024 had both text fields. The first four SHA-256 bytes of the trimmed lowercase title interpreted as a big-endian integer select holdout when divisible by five. 824 training and 200 holdout rows. No Kaggle tickets trained this checkpoint.

Python 3.11 CPU, distilbert/distilbert-base-uncased, sorted labels, seed 42, AdamW learning rate 0.00003, 3 epochs, shuffled batches of 16, gradient norm clipped at 1.0, title and description joined with a space, dynamic padding, maximum 128 tokens. Upstream base revision and dependencies were not fully pinned. Retraining may differ.

## Historical evaluation and limits

The training run reported 90.50% accuracy and 90.32% macro F1 across the 200 holdout tickets. Five test rows subsequently showed template overlap with training. These figures describe the original split only. No independent production sample or human review outcome is implied. This checkpoint predicts category only. Shipping, returns and privacy require separate review handling.

From the repository root with the original CPU dependencies installed, verify a downloaded ZIP offline. The script checks both digests and recomputes predictions without reading the stored metrics.

```sh
python3 ml/audit.py
HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 python3 ml/replay.py models/distilbert-five-labels.zip
```

## Published copy

[Release distilbert-v1](https://github.com/sahilsharma6162/triage-ticketing-system/releases/tag/distilbert-v1) points to feature release commit ea60a396886aada611195b40a7ab856ae6b685e5. Training took place on the earlier commit above. [Preservation CI](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50331679709) downloaded the published ZIP again and verified its SHA-256. Use `sh scripts/fetch-model.sh` from a clean checkout to retrieve and verify the files. Keep this tag fixed. Later candidates need separate evaluation, explicit publication approval and a new version.

[Clean release replay](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50331875501/job/155261375418) ran `HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 python ml/replay.py models/distilbert-five-labels.zip` in a fresh Linux checkout. The 200-ticket result was 0.905 accuracy and 0.903206022352968 macro F1. This replay preceded the Transformers major version upgrade.

[Upgraded runtime replay](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332489670/job/155263548447) used Transformers 5.27.1 and reproduced the same accuracy and macro F1 on all 200 holdout tickets.

## Separate five-category candidate · 20 December 2026

On 300 held-out tickets from a partly synthetic five-category fixture, DistilBERT achieved 90.33% (86.39%–93.75%) accuracy and 90.28% (86.34%–93.56%) macro F1. Automatic decisions matched 249/264 labels, 94.32% (91.42%–96.99%) accuracy at 88.00% (83.89%–91.88%) coverage. Parentheses show 95% group bootstrap intervals.

[Training run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526120278) at `89da2050b80a3ad41960b3710228b4d774c5322a`. Temporary five-candidate artifact, weights SHA-256 `6e704fd76bcbe83e2b29791cbc341fd191d0b5b58d00aafdffd203d143aef30b`. The release above remains the application model. Base revision `12040accade4e8a0f71eabdb258fecc2e7e948be`. CPU, Transformers 4.57.6, scikit-learn 1.7.2. The [split card](experiments/five/README.md) fixes 622 training, 100 validation and 300 test cases, original seed and optimizer settings. Validation chose epoch 3 and threshold 0.70. [Reliability bins, confidence intervals and supporting evidence](benchmarks/five/README.md).

This internal benchmark covers five classes only. Shipping & Delivery, Returns & Exchanges and Privacy & Data rely on review hints and staff judgement. Reviewer-assigned tags never enter these metrics. No external datasets, user reviews or Claude suggestions were added.
