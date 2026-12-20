import hashlib
import json
import random
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

from experiments.kaggle.quality import clean, components
from ml.policy import LABELS

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'data/test-tickets.json'
OUT = Path(__file__).parent / 'frozen'
SEED = 42
CLASSES = sorted(LABELS[:5])


def digest(data):
    return hashlib.sha256(data).hexdigest()


def corpus():
    rows = json.loads(SOURCE.read_bytes())
    assert len({r['id'] for r in rows}) == len(rows)
    return {r['id']: r for r in sorted(rows, key=lambda r: r['id'])
            if all(clean(r.get(k)) for k in ('title','description','expectedCategory'))}


def shingles(text):
    w = text.split()
    return set(zip(w, w[1:], w[2:])) or {(text,)}


def clusters(rows):
    ids = sorted(rows)
    titles = [clean(rows[i]['title']) for i in ids]
    bodies = [clean(rows[i]['description']) for i in ids]
    docs = [(shingles(b), shingles(t+' '+b)) for t,b in zip(titles,bodies)]
    parents = list(range(len(ids)))
    def root(i):
        while i != parents[i]:
            i = parents[i]
        return i
    def join(i,j):
        a,b = root(i),root(j)
        parents[max(a,b)] = min(a,b)
    links = []
    for i,j in combinations(range(len(ids)),2):
        for a,b in zip(docs[i],docs[j]):
            if 9*len(a & b) >= 4*(len(a)+len(b)):
                join(i,j)
                links.append([ids[i],ids[j]])
                break
    representatives = [root(i) for i in range(len(ids))]
    conflicts = [pair for pair in links if len({rows[i]['expectedCategory'] for i in pair})>1]
    if conflicts:
        raise ValueError(conflicts)
    for i,j in enumerate(components(bodies,titles)):
        join(i,j)
    groups = defaultdict(list)
    dropped = {}
    for i,r in enumerate(representatives):
        if i == r:
            groups[ids[root(i)]].append(ids[i])
        else:
            dropped[ids[i]] = ids[r]
    return dict(groups), dropped, links


def partition(groups, rows, quotas, seed):
    bins = [[] for _ in quotas]
    rng = random.Random(seed)
    for label in CLASSES:
        pool = [g for g in groups.values() if rows[g[0]]['expectedCategory']==label]
        assert all(rows[i]['expectedCategory']==label for g in pool for i in g)
        rng.shuffle(pool)
        n = sum(map(len,pool))
        if quotas[0] is None:
            targets = [n//len(bins)+(j<n%len(bins)) for j in range(len(bins))]
        else:
            targets = quotas[:-1]+[n-sum(quotas[:-1])]
        for g in sorted(pool,key=len,reverse=True):
            choices = [j for j,t in enumerate(targets) if t>=len(g)]
            if not choices:
                raise ValueError('Group cannot fit without breaking quotas')
            j = rng.choices(choices,weights=[targets[k] for k in choices])[0]
            bins[j].extend(g)
            targets[j] -= len(g)
        assert not any(targets)
    return [sorted(b) for b in bins]


def build():
    rows = corpus()
    assert set(r['expectedCategory'] for r in rows.values()) == set(CLASSES)
    groups, dropped, links = clusters(rows)
    test, val, train = partition(groups,rows,[60,20,0],SEED)
    dev = set(train+val)
    folds = partition({k:g for k,g in groups.items() if k in dev},rows,[None]*5,SEED+1)
    files = {}
    counts = {}
    for name,ids in [('train',train),('validation',val),('test',test)]+[(f'fold{i}',v) for i,v in enumerate(folds)]:
        files[name+'.txt'] = ''.join(i+'\n' for i in ids).encode()
        counts[name] = Counter(rows[i]['expectedCategory'] for i in ids)
    meta = dict(seed=SEED,fold_seed=SEED+1,source_sha256=digest(SOURCE.read_bytes()),
                excluded_incomplete=sorted(set(r['id'] for r in json.loads(SOURCE.read_bytes()))-rows.keys()),
                near_links=links,excluded_to_representative=dropped,clusters=len(groups),
                counts=counts,sha256={k:digest(v) for k,v in files.items()})
    files['manifest.json'] = (json.dumps(meta,sort_keys=True,indent=2)+'\n').encode()
    return files


def verify():
    files = build()
    for name,expected in files.items():
        if (OUT/name).read_bytes()!=expected:
            raise ValueError('Frozen split mismatch '+name)
    return {k[:-4]:v.decode().splitlines() for k,v in files.items() if k.endswith('.txt')}


if __name__ == '__main__':
    if not OUT.exists():
        files = build()
        OUT.mkdir()
        for name,data in files.items():
            with (OUT/name).open('xb') as f:
                f.write(data)
    print({k:len(v) for k,v in verify().items()})
