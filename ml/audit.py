"""Audit the historical split without modifying any examples."""
import json
import hashlib
import re
from collections import Counter
from pathlib import Path


def normalize(text):
    return ' '.join(re.findall(r'[a-z]+|[0-9]+', text.lower()))


def fold(row):
    title = row['title'].strip().lower().encode()
    return int.from_bytes(hashlib.sha256(title).digest()[:4], 'big') % 5


def audit(data):
    valid = [r for r in data if all(isinstance(r.get(k), str) and r[k].strip()
             for k in ('title', 'description', 'expectedCategory'))]
    train = [r for r in valid if fold(r)]
    test = [r for r in valid if not fold(r)]
    report = dict(total=len(data), valid=len(valid), train=len(train), holdout=len(test),
                  classes=Counter(r['expectedCategory'] for r in valid))
    for key in ('title', 'description'):
        group = lambda r: normalize(r[key])
        seen = {group(r) for r in train}
        report[key] = dict(unique=len({group(r) for r in valid}),
                           overlapping_holdout_rows=sum(group(r) in seen for r in test))
    return report


if __name__ == '__main__':
    print(json.dumps(audit(json.loads(Path('data/test-tickets.json').read_text())), indent=2))
