"""Rescore frozen weights. Never move a training example into the holdout."""
import json
import sys
from pathlib import Path
from collections import Counter
import torch
from transformers import AutoModelForSequenceClassification,AutoTokenizer
from sklearn.metrics import classification_report
from quality import clean,components

sys.path.insert(0,str(Path('ml').resolve()))
from audit import fold

rows=[r for r in json.loads(Path('data/test-tickets.json').read_text()) if r.get('title') and r.get('description')]
assert len(rows)==1024
groups=components([clean(r['description']) for r in rows],[clean(r['title']) for r in rows])
trained={g for r,g in zip(rows,groups) if fold(r)}
test=[(r,g) for r,g in zip(rows,groups) if not fold(r)]
assert len(test)==200
tokenizer=AutoTokenizer.from_pretrained('models',local_files_only=True)
model=AutoModelForSequenceClassification.from_pretrained('models',local_files_only=True).eval()
predictions=[]
with torch.inference_mode():
    for i in range(0,len(test),16):
        inputs=tokenizer([r['title']+' '+r['description'] for r,g in test[i:i+16]],padding=True,truncation=True,max_length=128,return_tensors='pt')
        scores=model(**inputs).logits.softmax(-1)
        predictions.extend((model.config.id2label[int(v.argmax())],float(v.max())) for v in scores)
def report(kept):
    expected=[test[i][0]['expectedCategory'] for i in kept]
    predicted=[predictions[i][0] for i in kept]
    accepted=[i for i in kept if predictions[i][1]>=.90]
    return dict(total=len(kept),correct=sum(a==b for a,b in zip(expected,predicted)),
                above_threshold=len(accepted),correct_above_threshold=sum(predictions[i][0]==test[i][0]['expectedCategory'] for i in accepted),
                metrics=classification_report(expected,predicted,output_dict=True,zero_division=0))
result=dict(groups=len(set(groups)),excluded=[r['id'] for r,g in test if g in trained],
            original=report(range(len(test))),filtered=report([i for i,(r,g) in enumerate(test) if g not in trained]))
print('frozen',json.dumps(result))
Path('frozen.json').write_text(json.dumps(result,indent=2))

from policy import review_hint
deferred=[]
for (row,group),(label,confidence) in zip(test,predictions):
    if group not in trained and (confidence < .9 or review_hint(row['title']+' '+row['description'])):
        deferred.append(row['id'])
print('deferred_fixture_ids',json.dumps(deferred))
