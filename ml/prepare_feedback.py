import json
import hashlib
import sys
from pathlib import Path
from policy import LABELS


def normalize(value):
    return ' '.join(value.lower().split())


def prepare(base, reviewed):
    taxonomy = json.loads((Path(__file__).resolve().parents[1]/'web/taxonomy.json').read_text())
    records = [r for r in base if r.get('title','').strip() and r.get('description','').strip()]
    seen = {normalize(r['title']) for r in records}
    texts = {normalize(r['description']) for r in records}
    existing = {r['expectedCategory'] for r in records}
    counts = {'added':0, 'duplicate':0, 'excluded':0, 'reserved':0}
    for r in reviewed:
        title = r.get('title')
        description = r.get('description')
        label = r.get('expectedCategory')
        tag = r.get('subcategory')
        if (r.get('approvedForTraining') is not True or label not in LABELS or label not in existing
                or (tag is not None and (not isinstance(tag,str) or tag not in taxonomy[label]))
                or not isinstance(title,str) or not isinstance(description,str)
                or not title.strip() or not description.strip()):
            counts['excluded'] += 1
            continue
        if normalize(title) in seen or normalize(description) in texts:
            counts['duplicate'] += 1
            continue
        key = hashlib.sha256(title.strip().lower().encode()).digest()
        if int.from_bytes(key[:4],'big') % 5 == 0:
            counts['reserved'] += 1
            continue
        records.append({'title':title.strip(),'description':description.strip(),'expectedCategory':label})
        if tag is not None:
            records[-1]['subcategory'] = tag
        seen.add(normalize(title))
        texts.add(normalize(description))
        counts['added'] += 1
    return records,counts


if __name__=='__main__':
    source, reviewed, output = map(Path,sys.argv[1:])
    records, counts = prepare(json.loads(source.read_text()),json.loads(reviewed.read_text()))
    with output.open('x') as stream:
        json.dump(records,stream,indent=2)
    print(counts)
