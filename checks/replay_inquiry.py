"""Read-only model replay. Never populate reviewer response files."""
import hashlib
import json
from pathlib import Path
import subprocess

IDS = ['test_0851', 'test_0975', 'test_0976', 'test_0990', 'test_1010']

REPLAY = """
import api, sys, json
for row in json.load(sys.stdin):
    ticket = api.Ticket(title=row['title'], description=row['description'])
    base = api.classifier(ticket.title+' '+ticket.description, truncation=True, max_length=128)[0]
    response = api.predict(ticket)
    print('INQUIRY_REPLAY', row['id'], json.dumps(dict(
        base=base['label'], provider=response['provider'], suggestion=response['category'])))
"""


def main():
    raw = Path('data/test-tickets.json').read_bytes()
    if hashlib.sha256(raw).hexdigest() != '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9':
        raise ValueError('Fixture changed')
    cases = [{k: row[k] for k in ('id', 'title', 'description')}
             for row in json.loads(raw) if row['id'] in IDS]
    if sorted(row['id'] for row in cases) != IDS:
        raise ValueError('Missing or repeated inquiry')
    subprocess.run(['docker', 'compose', 'exec', '-T', 'ml', 'python', '-c', REPLAY],
                   input=json.dumps(cases), text=True, check=True)


if __name__ == '__main__':
    main()
