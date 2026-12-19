"""Build a standalone review form with ticket text only."""
import hashlib
import json
from pathlib import Path
import sys
from score_review import DEFERRED, LABELS


def build(dummy=False):
    if dummy:
        rows = [dict(id=f'dummy-{i}', title=f'DUMMY {i}', description='Synthetic UI test') for i in range(27)]
    else:
        data = Path('data/test-tickets.json').read_bytes()
        if hashlib.sha256(data).hexdigest() != '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9':
            raise ValueError('Fixture changed')
        rows = []
        for item in json.loads(data):
            if item['id'] in DEFERRED:
                pair = [item['title'], item['description']]
                key = hashlib.sha256(json.dumps(pair).encode()).hexdigest()
                rows.append(dict(id=key, title=pair[0], description=pair[1]))
    if len({r['id'] for r in rows}) != 27:
        raise ValueError('Expected 27 distinct rows')
    template = Path(__file__).with_name('review.template.html').read_text()
    return template.replace('__LABELS__', json.dumps(LABELS)).replace('__ROWS__', json.dumps(rows).replace('<', r'\u003c'))


if __name__ == '__main__':
    if sys.argv[1:] not in ([], ['--dummy']):
        raise SystemExit('Use --dummy or no arguments')
    dummy = bool(sys.argv[1:])
    target = Path('private-feedback', 'dummy.html' if dummy else 'review.html')
    target.parent.mkdir(exist_ok=True)
    with target.open('x') as out:
        out.write(build(dummy))
