"""Compare published numbers with the committed evaluation reports."""
import json
from pathlib import Path


def report(name):
    return json.loads(Path('benchmarks', name + '.json').read_text())


def pct(value):
    return f'{value:.2%}'


trained = report('distilbert')
grouped = report('grouped')
hybrid = report('hybrid-screened')
screened = grouped['frozen']['filtered']
automatic = hybrid['automatic']
assert screened['total'] == hybrid['all']['n'] == 195
assert automatic['n'] + hybrid['review']['n'] == screened['total']
assert trained['macro avg']['support'] == 200
assert grouped['grouped']['impact']['n'] == 50000
base = [pct(trained['accuracy']), pct(trained['macro avg']['f1-score'])]
routing = [pct(automatic['correct']/automatic['n']), pct(automatic['n']/screened['total']),
           pct(screened['correct']/screened['total']), pct(hybrid['all']['correct']/screened['total'])]
priority = pct(grouped['grouped']['impact']['accuracy'])
for path, figures in {
    'README.md': base + routing + [priority],
    'MODEL_CARD.md': base,
    'benchmarks/interview.md': base + routing + [priority],
    'benchmarks/resume.md': routing,
    'web/main.tsx': routing,
    'benchmarks/portfolio.md': routing,
    'RELEASE_NOTES.md': base + routing + [priority],
}.items():
    body = Path(path).read_text()
    for value in figures:
        if value not in body:
            raise ValueError(f'{path} missing {value}')
    for line in body.splitlines():
        if routing[0] in line and routing[1] not in line:
            raise ValueError(f'{path} missing coverage')
print('Reports agree:', *base, *routing, priority)

five = report('five/report')
assert five['n'] == 300 and five['auto'] + five['review'] == five['n']
assert sum(map(sum, five['confusion'])) == five['n']
assert sum(row[i] for i,row in enumerate(five['confusion'])) == round(five['metrics']['base']['value'] * five['n'])
mask = Path('benchmarks/five/routes.txt').read_text().strip()
assert len(mask) == five['n'] and mask.count('1') == five['auto'] and mask.count('0') == five['review']
for path in ['README.md','MODEL_CARD.md','benchmarks/resume.md','benchmarks/interview.md','benchmarks/five/README.md']:
    body = Path(path).read_text()
    for name in ['base','automatic','coverage']:
        entry = five['metrics'][name]
        interval = '–'.join(map(pct,entry['ci95']))
        assert f"{pct(entry['value'])} ({interval})" in body, (path,name)
    for line in body.splitlines():
        if pct(five['metrics']['automatic']['value']) in line:
            assert pct(five['metrics']['coverage']['value']) in line, path
print('Grouped results agree with the one-time scoring report')

from statistics import mean, stdev
folds = report('five/folds')
assert len(folds)==5 and sum(fold['n'] for fold in folds)==722
record = Path('benchmarks/five/README.md').read_text()
for k in ['accuracy','macro_f1']:
    values = [fold[k] for fold in folds]
    assert f'{mean(values):.2%} ± {100*stdev(values):.2f} pp' in record
print('Development CV checked separately')
