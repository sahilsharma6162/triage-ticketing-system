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
