"""Predeclared diagnostics. Never promote a model as a side effect."""
import csv
import io
import json
import sys
from collections import Counter
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, recall_score
from sklearn.model_selection import GroupKFold, StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from quality import clean,components,structured,text_rows
from source import acquire
from impact import features

def read(ref,sha):
    raw,meta=acquire(ref)
    if meta['sha256']!=sha:
        raise ValueError('Dataset revision changed. Audit required.')
    return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))),meta

def score(rows,group_ids,structured_data=False):
    x,y=zip(*rows)
    x,y,g=np.array(x),np.array(y),np.array(group_ids)
    assert len(x)==len(g)
    labels=sorted(set(y))
    summary=dict(n=len(x),classes=Counter(y.tolist()),groups=len(set(g)),largest_group=max(Counter(g).values()))
    if summary['groups']<5:
        return dict(**summary,blocked='too few independent groups')
    splits=GroupKFold(5) if structured_data else StratifiedGroupKFold(5,shuffle=True,random_state=42)
    predictions=np.empty_like(y)
    baseline=np.empty_like(y)
    control=np.empty_like(y)
    folds=[]
    seen=np.zeros(len(y),dtype=int)
    for i,(a,b) in enumerate(splits.split(x,y,g)):
        assert set(g[a]).isdisjoint(g[b])
        if len(set(y[a]))!=len(labels):
            return dict(**summary,blocked='training fold missing a class')
        seen[b]+=1
        def fit(target):
            prep=StandardScaler() if structured_data else TfidfVectorizer(ngram_range=(1,2),min_df=2,sublinear_tf=True,max_features=35000)
            model=make_pipeline(prep,LogisticRegression(C=1,max_iter=600,class_weight='balanced'))
            return model.fit(x[a],target).predict(x[b])
        predictions[b]=fit(y[a])
        control[b]=fit(np.random.default_rng(42+i).permutation(y[a]))
        baseline[b]=Counter(y[a]).most_common(1)[0][0]
        folds.append(dict(test=len(b),groups=len(set(g[b])),macro_f1=f1_score(y[b],predictions[b],labels=labels,average='macro',zero_division=0)))
    assert (seen==1).all()
    return dict(**summary,folds=folds,accuracy=accuracy_score(y,predictions),majority_accuracy=accuracy_score(y,baseline),
                macro_f1=f1_score(y,predictions,average='macro'),shuffled_macro_f1=f1_score(y,control,average='macro'),
                recall=dict(zip(labels,recall_score(y,predictions,labels=labels,average=None).tolist())))

def text_check(records):
    groups,rejected=text_rows(records)
    keys=sorted(groups)
    ids=components([body for _,body in keys])
    report=dict(raw=len(records),excluded=rejected,distinct_pairs=len(keys),
                duplicates_or_conflicts=len(records)-sum(rejected.values())-len(keys))
    for index,name in enumerate(('ticket_type','priority')):
        rows=[]
        kept=[]
        for key,group in zip(keys,ids):
            labels={v[index] for v in groups[key]}
            if len(labels)==1:
                rows.append((' '.join(key),labels.pop()))
                kept.append(group)
        report[name]=dict(conflicts=len(keys)-len(rows),**score(rows,kept))
    return report

def internal():
    raw=json.loads(Path('data/test-tickets.json').read_text())
    valid=[r for r in raw if clean(r.get('description')) and clean(r.get('title'))]
    subjects=[clean(r['title']) for r in valid]
    bodies=[clean(r['description']) for r in valid]
    ids=components(bodies,subjects)
    rows=[(s+' '+b,r['expectedCategory']) for s,b,r in zip(subjects,bodies,valid)]
    return score(rows,ids)

if __name__=='__main__':
    result={'relay_text_baseline':internal()}
    records,meta=read('suraj520/customer-support-ticket-dataset','b06a9cde84da65db388bd964d75f88ee1eed96607cf75d0c35f09c3f11bf8bea')
    result['tickets']={**meta,**text_check(records)}
    records,meta=read('albertobircoci/support-ticket-priority-dataset-50k','1188b1650f7efd442f5173dd9d8d42d7cc07c9aa61c656937be482f2dbf54b3f')
    rows,rejected=structured(records)
    companies,x,y=zip(*rows)
    result['impact']=dict(**meta,raw=len(records),excluded=rejected,**score(list(zip(features(np.array(x)),y)),companies,True))
    for key,value in result.items():
        print('study',key,json.dumps(value))
    Path('audit.json').write_text(json.dumps(result,indent=2))

    # Fit the advisory estimator only after all out-of-fold predictions have been scored.
    xt=features(np.array(x))
    scaler=StandardScaler().fit(xt)
    model=LogisticRegression(C=1,max_iter=600,class_weight='balanced').fit(scaler.transform(xt),y)
    checks=[[0,0,0,0,0,0],[17,3,12,0,0,0],[400,23,60,1,0,0],[1,0,0,0,1,1],[50,5,15,0,0,0]]
    logits=model.decision_function(scaler.transform(features(np.array(checks))))
    exported=dict(labels=model.classes_.tolist(),coef=(model.coef_/scaler.scale_).tolist(),
        intercept=(model.intercept_-model.coef_@(scaler.mean_/scaler.scale_)).tolist(),
        cases=[dict(values=v,logits=p.tolist()) for v,p in zip(checks,logits)])
    for k,v in exported.items():
        print('advisory',k,json.dumps(v))
