"""Deterministic input checks and grouping. Labels never define similarity."""
import math
import re
import unicodedata
from collections import Counter, defaultdict

FIELDS = ('customers_affected','error_rate_pct','downtime_min','payment_impact_flag','security_incident_flag','data_loss_flag')
PRIORITIES = {'high','medium','low'}
TYPES = {'technical issue','billing inquiry','cancellation request','product inquiry','refund request'}


def clean(value):
    if not isinstance(value,str):
        return ''
    value=unicodedata.normalize('NFKC',value).casefold().replace('’',"'")
    value=re.sub(r"n['’]t\b"," not",value)
    value=re.sub(r'https?://\S+|www\.\S+',' url ',value)
    value=re.sub(r'\S+@\S+',' email ',value)
    value=re.sub(r'\{[^}]*\}|\b[\w-]*\d{5,}[\w-]*\b',' identifier ',value)
    value=re.sub(r'(?:\+?\d[\s().-]*){8,}',' phone ',value)
    return ' '.join(re.findall(r'\w+',value))


def components(texts,subjects=None):
    """Join repeated subjects, template openings and near copies using trigram sets."""
    parents=list(range(len(texts)))
    def root(i):
        while i!=parents[i]:
            parents[i]=parents[parents[i]]
            i=parents[i]
        return i
    def join(i,j):
        a,b=root(i),root(j)
        parents[max(a,b)]=min(a,b)
    def shingles(text):
        words=text.split()
        return set(zip(words,words[1:],words[2:])) or {(text,)}
    docs=[shingles(text) for text in texts]
    freq=Counter(g for doc in docs for g in doc)
    postings=defaultdict(list)
    seen={}
    for i,doc in enumerate(docs):
        words=texts[i].split()
        keys=[('exact',texts[i])]
        if len(words)>=10:
            keys.append(('opening',tuple(words[:10])))
        if subjects and subjects[i]:
            keys.append(('subject',subjects[i]))
        for key in keys:
            join(i,seen.setdefault(key,i))
        prefix=sorted(doc,key=lambda g:(freq[g],g))[:len(doc)-math.ceil(.8*len(doc))+1]
        candidates=set()
        for g in prefix:
            candidates.update(postings[g])
            postings[g].append(i)
        for j in candidates:
            if root(i)!=root(j) and 5*len(doc & docs[j])>=4*len(doc | docs[j]):
                join(i,j)
    return [root(i) for i in range(len(texts))]


def text_rows(records):
    excluded=Counter()
    groups=defaultdict(set)
    for r in records:
        body=clean(r.get('Ticket Description'))
        subject=clean(r.get('Ticket Subject'))
        kind=(r.get('Ticket Type') or '').strip().casefold()
        priority=(r.get('Ticket Priority') or '').strip().casefold()
        if priority=='critical':
            priority='high'
        if not body or not subject:
            excluded['missing_text']+=1
        elif kind not in TYPES or priority not in PRIORITIES:
            excluded['invalid_label']+=1
        else:
            groups[(subject,body)].add((kind,priority))
    return groups,excluded


def structured(records):
    counts=Counter()
    by_id=defaultdict(set)
    for r in records:
        company=(r.get('company_id') or '').strip()
        ticket=(r.get('ticket_id') or '').strip()
        priority=(r.get('priority') or '').strip().casefold()
        if not company or not ticket or priority not in PRIORITIES:
            counts['missing_key_or_bad_label']+=1
            continue
        try:
            values=tuple(float(r[k]) for k in FIELDS)
        except (KeyError,TypeError,ValueError):
            counts['missing_or_nonnumeric']+=1
            continue
        if (not all(math.isfinite(v) and v>=0 for v in values) or not values[0].is_integer()
            or values[1]>100 or any(v not in (0,1) for v in values[3:])):
            counts['out_of_range']+=1
            continue
        by_id[ticket].add((company,values,priority))
    counts['conflicting_ids']=sum(len(v)>1 for v in by_id.values())
    return [next(iter(v)) for v in by_id.values() if len(v)==1],counts
