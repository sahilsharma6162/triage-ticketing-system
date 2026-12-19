import json
import hashlib
import sys
from pathlib import Path
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from sklearn.metrics import classification_report
from policy import LABELS

torch.manual_seed(42)
data = json.loads(Path(sys.argv[1]).read_text())
rows = [t for t in data if t.get('title') and t.get('description')]
labels = sorted({t['expectedCategory'] for t in rows})
assert set(labels).issubset(LABELS)
def holdout(t):
    key = t['title'].strip().lower().encode()
    return int.from_bytes(hashlib.sha256(key).digest()[:4], 'big') % 5 == 0

train = [t for t in rows if not holdout(t)]
test = [t for t in rows if holdout(t)]
assert set(labels) == {t['expectedCategory'] for t in train}
device = 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
base = 'distilbert/distilbert-base-uncased'
tokenizer = AutoTokenizer.from_pretrained(base)
model = AutoModelForSequenceClassification.from_pretrained(base, num_labels=len(labels),
    id2label=dict(enumerate(labels)), label2id={k:i for i,k in enumerate(labels)}).to(device)
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-5)
def encode(batch):
    return tokenizer([t['title']+' '+t['description'] for t in batch], padding=True, truncation=True, max_length=128, return_tensors='pt').to(device)

model.train()
for epoch in range(3):
    for batch in torch.utils.data.DataLoader(train, batch_size=16, shuffle=True, collate_fn=list):
        targets = torch.tensor([labels.index(t['expectedCategory']) for t in batch],device=device)
        optimizer.zero_grad()
        loss = model(**encode(batch), labels=targets).loss
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.0)
        optimizer.step()
    print('Completed epoch',epoch+1,flush=True)
model.eval()
predictions = []
with torch.inference_mode():
    for i in range(0,len(test),16):
        predictions.extend(labels[j] for j in model(**encode(test[i:i+16])).logits.argmax(-1).tolist())
metrics = classification_report([t['expectedCategory'] for t in test],predictions,output_dict=True,zero_division=0)
out = Path(sys.argv[2])
model.save_pretrained(out)
tokenizer.save_pretrained(out)
(out/'metrics.json').write_text(json.dumps(metrics,indent=2))
print(metrics)
