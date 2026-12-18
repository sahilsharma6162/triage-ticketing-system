"""Check Kaggle dataset metadata before retrieving any training rows."""
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import zipfile

REF = 'suraj520/customer-support-ticket-dataset'
BASES = ['https://api.kaggle.com/v1/', 'https://www.kaggle.com/api/v1/']
CC0 = {'cc0-1.0', 'cc0: public domain', 'cc0', 'cc0 1.0', 'cc0-1.0: public domain'}


def fetch(path, fmt):
    for base in BASES:
        try:
            request = urllib.request.Request(base + path, headers={'User-Agent':'RelayDatasetAudit/1.0'})
            with urllib.request.urlopen(request, timeout=35) as response:
                data = response.read(32_000_001)
            if len(data) > 32_000_000:
                raise ValueError('Oversize download')
            return fmt(data)
        except Exception as exc:
            print('Kaggle endpoint', base, type(exc).__name__, getattr(exc,'code',''))
    raise RuntimeError('No usable Kaggle response')


def permitted(metadata, ref=REF):
    if metadata.get('ref',ref) != ref:
        raise ValueError('Different reference')
    license_name = metadata.get('licenseName','')
    print('Dataset',ref,'license',license_name,'version',metadata.get('currentVersionNumber'))
    if license_name.lower().strip() not in CC0:
        raise ValueError('Expected explicit CC0 metadata')
    return license_name


def acquire(ref=REF):
    try:
        metadata=fetch('datasets/view/'+ref,json.loads)
    except RuntimeError:
        matches=fetch('datasets/list?search='+ref.split('/')[1],json.loads)
        metadata=next(r for r in matches if r['ref']==ref)
    license_name=permitted(metadata,ref)
    version=int(metadata['currentVersionNumber'])
    archive=fetch('datasets/download/'+ref+'?datasetVersionNumber='+str(version),lambda b:zipfile.ZipFile(io.BytesIO(b)))
    csvs=[f for f in archive.infolist() if f.filename.lower().endswith('.csv')]
    if len(csvs)!=1 or csvs[0].file_size>75_000_000:
        raise ValueError('Unexpected archive layout')
    raw=archive.read(csvs[0])
    return raw,dict(ref=ref,version=version,license=license_name,sha256=hashlib.sha256(raw).hexdigest())


if __name__=='__main__':
    for query in ['support%20ticket%20priority','customer%20support%20tickets']:
        try:
            for item in fetch('datasets/list?search='+query,json.loads)[:15]:
                print('source',item.get('ref'),item.get('licenseName'),item.get('totalBytes'))
        except RuntimeError:
            pass
    data,details=acquire()
    print('verified',json.dumps(details))
