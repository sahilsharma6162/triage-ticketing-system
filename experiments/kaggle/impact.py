"""Separate, advisory priority experiment. Labels and their encodings are never features."""
from collections import Counter
import csv
import json
import io
from pathlib import Path
import numpy as np
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import classification_report, accuracy_score
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from source import acquire

FIELDS=['customers_affected','error_rate_pct','downtime_min','payment_impact_flag','security_incident_flag','data_loss_flag']

def features(x):
    return np.column_stack([np.log1p(x[:,:3]),x[:,3:],np.minimum(x[:,:3], [1000,100,240]),x[:,:3],
        x[:,0,None]>[0,10,50,100,500],x[:,1,None]>[0,1,5,10,20],x[:,2,None]>[0,5,15,30,60]])

def run(raw,metadata):
    assert metadata['sha256']=='1188b1650f7efd442f5173dd9d8d42d7cc07c9aa61c656937be482f2dbf54b3f'
    records=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    print('labels',Counter((r['priority'],r['priority_cat']) for r in records))
    print('ranges',[Counter(r[k] for r in records).most_common(3) for k in FIELDS])
    x=np.array([[float(r[k]) for k in FIELDS] for r in records])
    assert np.isfinite(x).all() and x.min()>=0 and np.isin(x[:,3:],[0,1]).all()
    y=np.array([r['priority'].lower() for r in records])
    groups=np.array([r['company_id'] for r in records])
    tr,te=next(GroupShuffleSplit(n_splits=1,test_size=.2,random_state=42).split(x,y,groups))
    assert not set(groups[tr]) & set(groups[te])
    print('intervals',x.min(axis=0),x.max(axis=0))
    scaler=StandardScaler().fit(features(x[tr]))
    z=scaler.transform(features(x))
    model=LogisticRegression(C=1,max_iter=500).fit(z[tr],y[tr])
    pred=model.predict(z[te])
    trees=HistGradientBoostingClassifier(max_iter=100,random_state=42).fit(x[tr],y[tr])
    base=Counter(y[tr]).most_common(1)[0][0]
    scores=dict(**metadata,train=len(tr),test=len(te),train_companies=len(set(groups[tr])),test_companies=len(set(groups[te])),
        majority=accuracy_score(y[te],[base]*len(te)),
        logistic=classification_report(y[te],pred,output_dict=True,zero_division=0),
        trees=classification_report(y[te],trees.predict(x[te]),output_dict=True,zero_division=0))
    print('impact',json.dumps(scores))
    params=dict(fields=FIELDS,labels=model.classes_.tolist(),coef=(model.coef_/scaler.scale_).tolist(),
        intercept=(model.intercept_-model.coef_@(scaler.mean_/scaler.scale_)).tolist())
    for key in params:
        print('params',key,json.dumps(params[key]))
    Path('impact.json').write_text(json.dumps(dict(scores=scores,params=params),indent=2))
