import json
import random
import sys
from pathlib import Path
from statistics import mean
from ml.policy import review_hint
from .split import CLASSES, SEED, corpus, verify

BASE = 'distilbert/distilbert-base-uncased'
REV = '12040accade4e8a0f71eabdb258fecc2e7e948be'
OUT = Path('candidate/five')


def text(row):
    return row['title']+' '+row['description']


def select(records):
    trials = []
    for threshold in range(70,101):
        chosen = [correct for score,correct,hint in records if not hint and score>=threshold/100]
        if len(chosen)>=30 and mean(chosen)>=.95:
            trials.append((len(chosen),threshold/100))
    return max(trials,key=lambda t:t[0])[1] if trials else 1.01


def calibration(records):
    bins = []
    for i in range(10):
        subset = [(s,y) for s,y,_ in records if min(9,int(s*10))==i]
        if subset:
            scores,correct = zip(*subset)
            bins.append(dict(lower=i/10,n=len(scores),confidence=mean(scores),accuracy=mean(correct)))
    return dict(bins=bins,ece=sum(b['n']*abs(b['confidence']-b['accuracy']) for b in bins)/len(records))


def train(train_ids,val_ids,fold=False):
    import torch
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    rows = corpus()
    random.seed(SEED)
    torch.manual_seed(SEED)
    tok = AutoTokenizer.from_pretrained(BASE,revision=REV)
    model = AutoModelForSequenceClassification.from_pretrained(BASE,revision=REV,
        num_labels=5,id2label=dict(enumerate(CLASSES)),label2id={v:k for k,v in enumerate(CLASSES)})
    opt = torch.optim.AdamW(model.parameters(),lr=3e-5)
    def encode(ids):
        return tok([text(rows[i]) for i in ids],padding=True,truncation=True,max_length=128,return_tensors='pt')
    def targets(ids):
        return [CLASSES.index(rows[i]['expectedCategory']) for i in ids]
    best = -1
    history = []
    for epoch in range(1,4):
        model.train()
        for ids in torch.utils.data.DataLoader(train_ids,batch_size=16,shuffle=True,collate_fn=list):
            opt.zero_grad()
            model(**encode(ids),labels=torch.tensor(targets(ids))).loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.)
            opt.step()
        print('epoch',epoch,flush=True)
        if fold and epoch<3:
            continue
        model.eval()
        with torch.inference_mode():
            probs = torch.cat([model(**encode(val_ids[i:i+16])).logits.softmax(-1)
                               for i in range(0,len(val_ids),16)])
        from sklearn.metrics import f1_score, accuracy_score
        scores,pred = probs.max(-1)
        y = targets(val_ids)
        f1 = float(f1_score(y,pred.tolist(),average='macro'))
        metrics = dict(epoch=epoch,accuracy=float(accuracy_score(y,pred.tolist())),macro_f1=f1,n=len(y))
        if fold:
            return metrics
        history.append(metrics)
        if f1>best:
            best = f1
            records = [(s,p==a,bool(review_hint(text(rows[i]))))
                       for s,p,a,i in zip(scores.tolist(),pred.tolist(),y,val_ids)]
            selected = dict(epoch=epoch,threshold=select(records),calibration=calibration(records))
            folder = OUT/f'epoch{epoch}'
            model.save_pretrained(folder)
            tok.save_pretrained(folder)
    selected.update(history=history,base=BASE,revision=REV)
    print('VALIDATION',json.dumps(selected),flush=True)
    (OUT/'selection.json').write_text(json.dumps(selected,indent=2))


if __name__=='__main__':
    split = verify()
    if sys.argv[1]=='fit':
        OUT.mkdir(parents=True,exist_ok=False)
        train(split['train'],split['validation'])
    else:
        k = int(sys.argv[1])
        hold = split[f'fold{k}']
        train_ids = sorted(set(split['train']+split['validation'])-set(hold))
        assert len(hold)+len(train_ids)==722 and not set(split['test']).intersection(train_ids+hold)
        result = train(train_ids,hold,True)
        print('FOLD',k,json.dumps(result))
        Path(f'fold{k}.json').write_text(json.dumps(result))
