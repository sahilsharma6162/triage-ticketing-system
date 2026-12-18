"""Offline verification of the December five-label checkpoint."""
import hashlib
import json
import sys
from pathlib import Path
from audit import fold

DATA = '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9'
ARCHIVE = 'e8d7e51933eacf294ffa4d160090808b42e05aca24ab4be81ded8aa7a5354982'


def verify(path, expected):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1048576), b''):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError(f'Unexpected SHA-256 for {path}')
    print(path, expected, flush=True)


def replay(archive):
    from tempfile import TemporaryDirectory
    from zipfile import ZipFile
    verify(archive, ARCHIVE)
    fixture = Path('data/test-tickets.json')
    verify(fixture, DATA)
    test = [r for r in json.loads(fixture.read_text())
            if r.get('title') and r.get('description') and not fold(r)]
    if len(test) != 200:
        raise ValueError('Holdout changed')
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    from sklearn.metrics import accuracy_score, f1_score
    with TemporaryDirectory() as folder, ZipFile(archive) as z:
        z.extractall(folder)
        tokenizer = AutoTokenizer.from_pretrained(folder, local_files_only=True)
        model = AutoModelForSequenceClassification.from_pretrained(
            folder, local_files_only=True, use_safetensors=True).eval()
        predictions = []
        with torch.inference_mode():
            for start in range(0, len(test), 16):
                texts = [r['title']+' '+r['description'] for r in test[start:start+16]]
                tokens = tokenizer(texts, padding=True, truncation=True, max_length=128, return_tensors='pt')
                predictions.extend(model.config.id2label[i] for i in model(**tokens).logits.argmax(-1).tolist())
    truth = [r['expectedCategory'] for r in test]
    acc = accuracy_score(truth, predictions)
    macro = f1_score(truth, predictions, average='macro', zero_division=0)
    print(json.dumps(dict(n=len(test), accuracy=acc, macro_f1=macro)))
    if (f'{acc:.2%}', f'{macro:.2%}') != ('90.50%', '90.32%'):
        raise ValueError('Checkpoint differs from historical results')


if __name__ == '__main__':
    replay(Path(sys.argv[1]))
