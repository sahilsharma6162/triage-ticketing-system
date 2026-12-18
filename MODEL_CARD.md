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
