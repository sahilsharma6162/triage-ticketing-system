import json
import random
from pathlib import Path
from .split import CLASSES, SEED, corpus, verify


def sample():
    rows = corpus()
    train = verify()['train']
    rng = random.Random(SEED)
    return [rows[i] for label in CLASSES for i in rng.sample(
        [key for key in train if rows[key]['expectedCategory']==label],50)]


if __name__=='__main__':
    target = Path('private-feedback/training-audit.md')
    target.parent.mkdir(exist_ok=True)
    with target.open('x') as f:
        print('# Five-category training audit\n',file=f)
        for row in sample():
            print('##', row['id'], '·',row['expectedCategory'],file=f)
            print('\n    '+row['title'].replace('\n','\n    ')+'\n',file=f)
            print('    '+row['description'].replace('\n','\n    ')+'\n',file=f)
