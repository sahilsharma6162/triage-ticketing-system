"""Noncommercial research on Tobi-Bueck/customer-support-tickets (CC BY-NC 4.0)."""
import csv
import hashlib
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ml'))
from policy import LABELS


def category(row):
    queue = row['queue'].lower()
    tags = {v.lower().strip() for k,v in row.items() if k and k.startswith('tag_') and v}
    for i,keys in [(7,{'gdpr','privacy','data protection','data privacy'}),
                   (6,{'returns','return','exchange','product return'}),
                   (5,{'delivery','shipping','shipment','logistics','tracking'}),
                   (2,{'security','password','login','authentication','account access'}),
                   (1,{'invoice','billing','payment','payments'}),
                   (3,{'feature request','enhancement'})]:
        if tags & keys or any(word in queue for word in keys):
            return LABELS[i]
    if 'feature' in tags and row['type'].lower()=='request':
        return LABELS[3]
    if queue in {'it support','technical support'}:
        return LABELS[0]
    if queue=='customer service' and row['type'].lower()=='request':
        return LABELS[4]
    return None


def prepare(files):
    rows, seen, rejected = [], set(), Counter()
    fingerprints = {}
    for path in files:
        raw=Path(path).read_bytes()
        fingerprints[Path(path).name]=hashlib.sha256(raw).hexdigest()
        text=raw.decode('utf-8-sig')
        reader=csv.DictReader(io.StringIO(text),delimiter=';' if text.splitlines()[0].count(';')>3 else ',')
        assert {'language','priority','subject','body','queue','type'} <= set(reader.fieldnames),reader.fieldnames
        for row in reader:
            if (row['language'] or '').lower()!='en':
                rejected['non_english']+=1
                continue
            priority=(row['priority'] or '').lower()
            title,body=(row['subject'] or '').strip(),(row['body'] or '').strip()
            if priority not in ('low','medium','high') or not title or not body:
                rejected['invalid']+=1
                continue
            def key(s):
                return ' '.join(re.findall('[a-z]+',s.lower()))
            keys={('subject',key(title)),('body',key(body))}
            if seen & keys:
                rejected['duplicate']+=1
                continue
            seen.update(keys)
            rows.append((title+' '+body,priority,category(row)))
    return rows,dict(hashes=fingerprints,excluded=rejected,usable=len(rows))


def supplement(path):
    mapping = {'delivery_options':5,'delivery_period':5,'change_shipping_address':5,
               'track_order':5,'get_invoice':1,'check_invoice':1,'recover_password':2,
               'registration_problems':2,'contact_human_agent':4,'contact_customer_service':4}
    challenge = {'track_order','check_invoice','registration_problems','contact_human_agent'}
    train, test, seen = [], [], set()
    with open(path,encoding='utf-8-sig') as stream:
        for row in csv.DictReader(stream):
            intent=row['intent']
            if intent not in mapping:
                continue
            text=re.sub(r'\{\{.*?\}\}', ' ',row['instruction'])
            key=' '.join(re.findall('[a-z]+',text.lower()))
            if not key or key in seen:
                continue
            seen.add(key)
            (test if intent in challenge else train).append((text,LABELS[mapping[intent]]))
    return train,test


def experiment(pairs,name,out,extra=None):
    x,y=zip(*pairs)
    counts=Counter(y)
    print(name,counts,flush=True)
    if min(counts.values())<10:
        return {'counts':counts,'skipped':'insufficient examples'}
    train_x,temp_x,train_y,temp_y=train_test_split(x,y,test_size=.30,stratify=y,random_state=42)
    dev_x,test_x,dev_y,test_y=train_test_split(temp_x,temp_y,test_size=.5,stratify=temp_y,random_state=42)
    if extra:
        train_x=list(train_x)+[t for t,c in extra[0]]
        train_y=list(train_y)+[c for t,c in extra[0]]
    tf=TfidfVectorizer(sublinear_tf=True, min_df=3, ngram_range=(1,2), max_features=40000)
    clf=LogisticRegression(C=4,max_iter=400,class_weight='balanced')
    clf.fit(tf.fit_transform(train_x),train_y)
    logits=clf.decision_function(tf.transform(dev_x))
    target=np.searchsorted(clf.classes_,dev_y)
    def probs(z,t):
        p=np.exp((z-z.max(axis=1,keepdims=True))/t)
        return p/p.sum(axis=1,keepdims=True)
    temperature=min([.5,.65,.8,1.,1.25,1.5,2.],key=lambda t:-np.log(probs(logits,t)[np.arange(len(target)),target]).mean())
    p=probs(logits,temperature)
    threshold=1.01
    for cutoff in [.5,.55,.6,.65,.7,.75,.8,.85,.9,.95]:
        keep=p.max(axis=1)>=cutoff
        if keep.sum()>=50 and (p.argmax(axis=1)[keep]==target[keep]).mean()>=.95:
            threshold=cutoff
            break
    test=probs(clf.decision_function(tf.transform(test_x)),temperature)
    labels=clf.classes_[test.argmax(axis=1)]
    keep=test.max(axis=1)>=threshold
    metrics=classification_report(test_y,labels,output_dict=True,zero_division=0)
    result=dict(counts=counts,train=len(train_x),validation=len(dev_x),test=len(test_x),
        temperature=temperature,threshold=threshold,accepted=int(keep.sum()),
        accepted_correct=int((labels[keep]==np.array(test_y)[keep]).sum()),metrics=metrics)
    if extra:
        cx,cy=zip(*extra[1])
        predicted=clf.predict(tf.transform(cx))
        result['supplement']=dict(added=Counter(c for t,c in extra[0]),challenge=classification_report(cy,predicted,output_dict=True,zero_division=0))
    print(name,json.dumps(result),flush=True)
    np.savez_compressed(out/(name+'.npz'),terms=tf.get_feature_names_out().astype(str),idf=tf.idf_,
        weights=clf.coef_,intercept=clf.intercept_,labels=clf.classes_,temperature=temperature,threshold=threshold)
    from candidate import LinearCandidate
    restored=LinearCandidate(out/(name+'.npz'),set(clf.classes_))
    for i,t in enumerate(test_x[:50]):
        check=restored.predict(t)
        assert check and check['label']==labels[i] and abs(check['score']-test[i].max())<1e-7
    return result


if __name__=='__main__':
    out=Path('candidate')
    out.mkdir(exist_ok=True)
    rows,report=prepare(sys.argv[1:3])
    print('audit',json.dumps(report),flush=True)
    report['urgency']=experiment([(x,u) for x,u,c in rows],'urgency',out)
    report['categories']=experiment([(x,c) for x,u,c in rows if c],'categories',out)
    if len(sys.argv)>3:
        report['hashes']['bitext']=hashlib.sha256(Path(sys.argv[3]).read_bytes()).hexdigest()
        report['augmented']=experiment([(x,c) for x,u,c in rows if c],'augmented',out,supplement(sys.argv[3]))
    (out/'report.json').write_text(json.dumps(report,indent=2))
    (out/'NOTICE.txt').write_text(Path('experiments/NOTICE.txt').read_text())
