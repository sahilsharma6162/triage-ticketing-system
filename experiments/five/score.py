import json
import math
import random
from collections import defaultdict
from pathlib import Path
from statistics import mean, median
from ml.policy import LABELS
from .split import CLASSES, clusters, corpus, verify


def measure(rows):
    metrics = {}
    auto = [r for r in rows if r['auto']]
    review = [r for r in rows if not r['auto']]
    def accuracy(subset,model):
        return mean(r[model]==r['expected'] for r in subset) if subset else None
    metrics['coverage'] = len(auto)/len(rows)
    metrics['automatic'] = accuracy(auto,'base')
    for model in ['base','logistic','majority','qwen','suggested']:
        metrics[model] = accuracy(rows,model)
        if model in ('base','qwen'):
            metrics['review_'+model] = accuracy(review,model)
        f1 = []
        for label in CLASSES:
            hits = sum(r[model]==label==r['expected'] for r in rows)
            n = sum(r['expected']==label for r in rows)
            p = sum(r[model]==label for r in rows)
            f1.append(2*hits/(n+p) if n+p else 0.)
            if model=='base':
                metrics[label+'/precision'] = hits/p if p else 0.
                metrics[label+'/recall'] = hits/n if n else 0.
                metrics[label+'/f1'] = f1[-1]
        metrics[model+'_macro_f1'] = mean(f1)
    return metrics


def bootstrap(rows, draws=2000):
    groups = defaultdict(list)
    for r in rows:
        groups[r['group']].append(r)
    units = list(groups.values())
    rng = random.Random(42)
    estimates = measure(rows)
    series = defaultdict(list)
    for _ in range(draws):
        sample = [r for g in rng.choices(units,k=len(units)) for r in g]
        for k,v in measure(sample).items():
            if v is not None:
                series[k].append(v)
    result = {}
    for k,v in estimates.items():
        values = sorted(series[k])
        interval = [values[math.ceil(q*len(values))-1] for q in (.025,.975)] if values else None
        result[k] = dict(value=v,ci95=interval,valid_draws=len(values))
    return result


def read(paths,ids):
    items = [json.loads(line) for path in paths for line in Path(path).read_text().splitlines()]
    if sorted(r['id'] for r in items)!=sorted(ids):
        raise ValueError('Prediction IDs mismatch')
    return {r['id']:r for r in items}


def run():
    data = corpus()
    ids = verify()['test']
    groups = {i:g for g,group in clusters(data)[0].items() for i in group}
    base = read(['predictions.jsonl'],ids)
    qwen = read([f'qwen{k}.jsonl' for k in range(4)],ids)
    rows = []
    for i in ids:
        r = dict(base[i],**qwen[i])
        assert r['base'] in CLASSES and r['qwen'] in LABELS and r['ms']>0
        r.update(expected=data[i]['expectedCategory'],group=groups[i],
                 suggested=r['base'] if r['auto'] else r['qwen'])
        rows.append(r)
    times = sorted(r['ms'] for r in rows)
    report = dict(n=len(ids),groups=len({r['group'] for r in rows}),
                  auto=sum(r['auto'] for r in rows),review=sum(not r['auto'] for r in rows),
                  labels=CLASSES,confusion=[[sum(r['expected']==a and r['base']==b for r in rows)
                  for b in CLASSES] for a in CLASSES],metrics=bootstrap(rows),
                  qwen_ms=dict(n=len(times),median=median(times),p95=times[math.ceil(.95*len(times))-1]))
    Path('report.json').write_text(json.dumps(report,indent=2))
    print('REPORT',json.dumps(report))
    print('ROUTES', ''.join('1' if r['auto'] else '0' for r in rows))


if __name__=='__main__':
    run()
