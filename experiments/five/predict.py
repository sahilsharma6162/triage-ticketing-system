import json
import os
import sys
import time
from pathlib import Path
from ml.policy import review_hint
from .fit import OUT, text
from .split import CLASSES, corpus, verify


def distil(split, rows):
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.dummy import DummyClassifier
    meta = json.loads((OUT/'selection.json').read_text())
    path = OUT/f"epoch{meta['epoch']}"
    tok = AutoTokenizer.from_pretrained(path,local_files_only=True)
    model = AutoModelForSequenceClassification.from_pretrained(path,local_files_only=True).eval()
    assert [model.config.id2label[i] for i in range(5)]==CLASSES
    vec = TfidfVectorizer(ngram_range=(1,2),sublinear_tf=True)
    train = vec.fit_transform([text(rows[i]) for i in split['train']])
    labels = [rows[i]['expectedCategory'] for i in split['train']]
    test = vec.transform([text(rows[i]) for i in split['test']])
    linear = LogisticRegression(max_iter=1000,random_state=42).fit(train,labels).predict(test)
    majority = DummyClassifier(strategy='most_frequent').fit(train,labels).predict(test)
    with torch.inference_mode(), open('predictions.jsonl','x') as f:
        for i,lr,maj in zip(split['test'],linear,majority):
            body = text(rows[i])
            encoded = tok(body,truncation=True,max_length=128,return_tensors='pt')
            score,idx = model(**encoded).logits.softmax(-1)[0].max(0)
            auto = not review_hint(body) and score.item()>=meta['threshold']
            print(json.dumps(dict(id=i,base=CLASSES[idx.item()],score=score.item(),auto=auto,
                                  logistic=str(lr),majority=str(maj))),file=f,flush=True)


def qwen(split,rows,k):
    from ml import api
    assert api.classifier is None and os.environ['OLLAMA_URL']
    assert k in range(4)
    post = api.httpx.post
    def cpu_post(*args,**kwargs):
        kwargs['json']['options']['num_gpu'] = 0
        return post(*args,**kwargs)
    api.httpx.post = cpu_post
    def verify_cpu():
        models = api.httpx.get(os.environ['OLLAMA_URL']+'/api/ps').json()['models']
        assert any(m['name']=='qwen3:4b' and m['size_vram']==0 for m in models)
    verify_cpu()
    with open(f'qwen{k}.jsonl','x') as f:
        for i in split['test'][k::4]:
            ticket = api.Ticket(title=rows[i]['title'],description=rows[i]['description'])
            start = time.perf_counter()
            prediction = api.predict(ticket)
            ms = (time.perf_counter()-start)*1000
            verify_cpu()
            assert prediction['provider']=='qwen-review'
            print(json.dumps(dict(id=i,qwen=prediction['category'],ms=ms)),file=f,flush=True)


if __name__=='__main__':
    if sys.argv[1]=='base':
        distil(verify(),corpus())
    else:
        qwen(verify(),corpus(),int(sys.argv[1]))
