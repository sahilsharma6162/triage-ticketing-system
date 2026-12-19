"""Check the approved fixture and public evaluation outputs without printing ticket text."""
import hashlib
import json
import re
from pathlib import Path

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

source = Path('data/test-tickets.json')
assert digest(source) == '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9'
rows = json.loads(source.read_bytes())
ids = {r['id'] for r in rows}
assert len(rows) == len(ids) == 1025
assert all(re.fullmatch(r'test_\d+',i) for i in ids)
assert [r['id'] for r in rows if not r.get('description')] == ['test_1008']
assert all(set(r) <= {'title','description','id','expectedCategory'} for r in rows)
texts = {r[k] for r in rows for k in ('title','description') if r.get(k)}
allowed = {r['expectedCategory'] for r in rows}
assert len(allowed)==5
allowed.update(['Shipping & Delivery','Returns & Exchanges','Privacy & Data',
                'distilbert','qwen-review','CC0: Public Domain','distilbert/distilbert-base-uncased',
                'suraj520/customer-support-ticket-dataset','albertobircoci/support-ticket-priority-dataset-50k'])

def inspect(value):
    if isinstance(value,dict):
        for k,v in value.items():
            assert k not in texts and '@' not in k
            assert k.lower() not in {'title','description','email','phone','address','body','prompt'}
            inspect(v)
    elif isinstance(value,list):
        for v in value:
            inspect(v)
    elif isinstance(value,str):
        assert value not in texts
        assert value in allowed or value in ids or re.fullmatch(r'scenario-\d{2}|[0-9a-f]{40}|[0-9a-f]{64}',value)

reports = sorted(Path('benchmarks').rglob('*.json'))
for path in reports:
    inspect(json.loads(path.read_bytes()))
cases = json.loads(Path('benchmarks/hybrid-regression.json').read_bytes())['cases']
assert [c['case_id'] for c in cases] == [f'scenario-{i:02}' for i in range(1,17)]
print('Verified fixture digest, 1025 IDs, 1024 complete rows and',len(reports),'JSON reports')
root = Path('experiments/five/frozen')
if root.exists():
    manifest = json.loads((root/'manifest.json').read_bytes())
    inspect(manifest)
    assert manifest['source_sha256']==digest(source)
    assert len(manifest['sha256'])==8
    for name,expected in manifest['sha256'].items():
        path = root/name
        assert digest(path)==expected and set(path.read_text().splitlines())<=ids
    mask = Path('benchmarks/five/routes.txt').read_text().strip()
    assert re.fullmatch('[01]{300}',mask) and mask.count('1')==264
    print('Verified eight ID-only splits and binary routing mask')
