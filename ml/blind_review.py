"""Collect a human decision for each blinded benchmark ticket."""
import json
from pathlib import Path
from policy import LABELS


def collect(folder):
    rows=json.loads((folder/'blind.json').read_text())
    output=folder/'reviews.json'
    if output.exists():
        raise FileExistsError('Reviews already exist')
    decisions={}
    for i,row in enumerate(rows,1):
        print(f"\n{i}/{len(rows)}  {row['title']}\n{row['description']}")
        for n,label in enumerate(LABELS,1):
            print(n,label)
        while True:
            choice=input('Category number > ').strip()
            if choice in [str(j) for j in range(1,len(LABELS)+1)]:
                decisions[row['id']]=LABELS[int(choice)-1]
                break
    with output.open('x') as stream:
        json.dump(decisions,stream,indent=2)


if __name__=='__main__':
    collect(Path('private-feedback'))
