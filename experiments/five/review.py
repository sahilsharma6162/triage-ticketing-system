import json
import random
import sys
from pathlib import Path
from benchmarks.score_review import agreement, metrics, read_answers
from .split import CLASSES, ROOT, corpus, digest, verify


def draw(ids, routes, rows):
    if len(ids)!=len(routes) or set(routes)-set('01') or len(set(ids))!=len(ids):
        raise ValueError('Invalid routing mask')
    rng = random.Random(42)
    selected = []
    for bit in '01':
        pool = [i for i,b in zip(ids,routes) if b==bit]
        selected.extend((i,bit) for i in rng.sample(pool,min(100,len(pool))))
    rng.shuffle(selected)
    public = []
    key = {}
    for i,b in selected:
        r = rows[i]
        token = digest(('five-v1/'+i).encode())
        public.append(dict(id=token,title=r['title'],description=r['description']))
        key[token] = (r['expectedCategory'],b)
    return public,key


def render(public):
    template = (ROOT/'benchmarks/review.template.html').read_text()
    return (template.replace('max="27"',f'max="{len(public)}"')
            .replace('__LABELS__',json.dumps(CLASSES))
            .replace('__ROWS__',json.dumps(public).replace('<',r'\u003c')))


def score(key,answers):
    if set(key)!=set(answers) or not set(answers.values())<=set(CLASSES):
        raise ValueError('Require exact coverage with five main categories')
    result = {}
    for bit,name in [('0','review'),('1','auto'),(None,'sample')]:
        expected = {k:y for k,(y,b) in key.items() if bit is None or b==bit}
        if not expected:
            result[name] = None
            continue
        m = metrics(expected,{k:answers[k] for k in expected},0,0)
        result[name] = dict(n=m['reviewed'],accuracy=m['review_accuracy'],
                            classes={c:m['deferred_by_reference'][c] for c in CLASSES})
    return result


if __name__=='__main__':
    routes = Path(sys.argv[1]).read_text().strip()
    public,key = draw(verify()['test'],routes,corpus())
    if len(sys.argv)==2:
        target = ROOT/'private-feedback/five-review.html'
        target.parent.mkdir(exist_ok=True)
        with target.open('x') as f:
            f.write(render(public))
        print(len(public),'blind cases')
    elif len(sys.argv) in (3,4):
        answers = [read_answers(Path(p)) for p in sys.argv[2:]]
        report = dict(reviewers=[score(key,a) for a in answers])
        if len(answers)==2:
            report['agreement'] = agreement(*answers)
        print(json.dumps(report,indent=2))
    else:
        raise SystemExit('Provide routes.txt and zero, one or two human exports')
