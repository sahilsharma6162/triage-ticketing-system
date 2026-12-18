"""Fixed, post-hoc integration evaluation on screened original categories."""
import json
import time
from pathlib import Path
from collections import Counter
import numpy as np
from fastapi.testclient import TestClient
from sklearn.metrics import f1_score
from api import app, classifier
from paired import score
import hashlib
from audit import fold
from quality import clean, components
from policy import LABELS


def summarize(rows):
    if not rows:
        return {'n':0}
    expected=[r['expected'] for r in rows]
    predicted=[r['suggested'] for r in rows]
    times=[r['ms'] for r in rows]
    return dict(n=len(rows), correct=sum(a==b for a,b in zip(expected,predicted)),
                median_ms=round(float(np.median(times)),2),
                p95_ms=round(float(np.percentile(times,95)),2))


def main():
    client=TestClient(app)
    info=client.get('/health').json()
    assert info['distilbert'] and info['ollama_configured']
    data=[r for r in json.loads(Path('data/test-tickets.json').read_text()) if r.get('title') and r.get('description')]
    ids=components([clean(r['description']) for r in data],[clean(r['title']) for r in data])
    train={group for row,group in zip(data,ids) if fold(row)}
    screened=[r for r,g in zip(data,ids) if g not in train and not fold(r)]
    assert len(screened)==195
    results=[]
    for row in screened:
        started=time.perf_counter()
        response=client.post('/predict',json={k:row[k] for k in ['title','description']})
        response.raise_for_status()
        elapsed=1000*(time.perf_counter()-started)
        guess=response.json()
        assert guess['provider'] in ('distilbert','qwen-review')
        auto=guess['provider']=='distilbert'
        assert (auto and guess['confidence']>=.9) or (not auto and guess['confidence']==0)
        text=row['title']+' '+row['description']
        base=classifier(text,truncation=True,max_length=128)[0]['label']
        key=hashlib.sha256(json.dumps([row['title'],row['description']]).encode()).hexdigest()
        results.append(dict(id=key,base=base,expected=row['expectedCategory'],suggested=guess['category'],auto=auto,ms=elapsed))
    stats=dict(all=summarize(results),automatic=summarize([r for r in results if r['auto']]),
               review=summarize([r for r in results if not r['auto']]),
               macro_f1_original_five=f1_score([r['expected'] for r in results],[r['suggested'] for r in results],labels=LABELS[:5],average='macro',zero_division=0),
               outside_original_five=sum(r['suggested'] not in LABELS[:5] for r in results),
               misses=Counter(r['expected'] for r in results if r['expected']!=r['suggested']))
    print('paired',json.dumps(score(results)))
    folder=Path('private-feedback')
    folder.mkdir(exist_ok=True)
    with (folder/'predictions.json').open('x') as out:
        json.dump(results,out)
    with (folder/'blind.json').open('x') as out:
        json.dump([dict(id=r['id'],title=t['title'],description=t['description'])
                   for r,t in zip(results,screened) if not r['auto']],out)
    print('screened',json.dumps(stats))


if __name__=='__main__':
    main()
