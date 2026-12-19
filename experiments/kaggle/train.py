"""Train on ticket text only. Never publish raw tickets or the vectorizer vocabulary."""
import csv
import io
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from source import acquire


def sanitize(s):
    s = re.sub(r'https?://\S+|\S+@\S+|\{[^}]*\}|\d+', ' ', s.lower())
    return ' '.join(re.findall('[a-z]+', s))


def evaluate(groups, index):
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import classification_report, accuracy_score, f1_score
    import numpy as np
    rows=[]
    for text,labels in groups.items():
        distinct={pair[index] for pair in labels}
        if len(distinct)==1:
            rows.append((text,distinct.pop()))
    counts=Counter(y for _,y in rows)
    report=dict(usable=len(rows),conflicts=len(groups)-len(rows),labels=counts)
    if len(counts)<2 or min(counts.values())<10:
        return report
    train,test=train_test_split(rows,test_size=.2,random_state=42,stratify=[y for _,y in rows])
    x,y=zip(*train)
    tx,ty=zip(*test)
    assert not set(x).intersection(tx)
    vectorizer=TfidfVectorizer(ngram_range=(1,2),min_df=2,sublinear_tf=True,max_features=35000)
    matrix=vectorizer.fit_transform(x)
    target=vectorizer.transform(tx)
    model=LogisticRegression(C=3,class_weight='balanced',max_iter=400)
    predicted=model.fit(matrix,y).predict(target)
    baseline=[Counter(y).most_common(1)[0][0]]*len(ty)
    shuffled=np.random.default_rng(42).permutation(y)
    control=LogisticRegression(C=3,class_weight='balanced',max_iter=400).fit(matrix,shuffled).predict(target)
    return dict(**report,train=len(y),test=len(ty),majority_accuracy=accuracy_score(ty,baseline),
                shuffled_macro_f1=f1_score(ty,control,average='macro'),
                metrics=classification_report(ty,predicted,output_dict=True,zero_division=0))


def main():
    raw,report=acquire()
    assert report['sha256']=='b06a9cde84da65db388bd964d75f88ee1eed96607cf75d0c35f09c3f11bf8bea'
    records=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    groups=defaultdict(set)
    for row in records:
        text=sanitize(row['Ticket Description'])
        kind=row['Ticket Type'].strip().lower()
        priority=row['Ticket Priority'].strip().lower()
        if priority=='critical':
            priority='high'
        if text and kind and priority in {'high','medium','low'}:
            groups[text].add((kind,priority))
    report.update(total=len(records),unique_descriptions=len(groups))
    for index,name in enumerate(('type','priority')):
        report[name]=evaluate(groups,index)
    print('results',json.dumps(report))
    Path('audit.json').write_text(json.dumps(report,indent=2))
    other,metadata=acquire('albertobircoci/support-ticket-priority-dataset-50k')
    records=csv.DictReader(io.StringIO(other.decode('utf-8-sig')))
    print('second',metadata,records.fieldnames)
    from impact import run
    run(other,metadata)


if __name__=='__main__':
    main()
