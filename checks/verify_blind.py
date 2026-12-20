"""Validate the offline review form without generating any category decisions."""
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from benchmarks.score_review import DEFERRED

root = Path("private-feedback")
rows = json.loads((root / "blind.json").read_text())
page = (root / "review.html").read_text()
source = json.loads(Path("data/test-tickets.json").read_text())
expected = {}
for record in source:
    if record['id'] in DEFERRED:
        pair = [record['title'], record['description']]
        expected[hashlib.sha256(json.dumps(pair).encode()).hexdigest()] = pair
assert len(rows) == len(expected) == 27
assert all(set(row) == {'id', 'title', 'description'} for row in rows)
assert {row['id']: [row['title'], row['description']] for row in rows} == expected
assert all(key in page for key in expected) and 'reviews.json' in page
print('27 distinct blinded tickets verified with export control')
