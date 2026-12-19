from collections import Counter
import pytest
from experiments.five.split import CLASSES, clusters, corpus, verify


def check(parts, groups):
    ids = [i for part in parts for i in part]
    assert len(ids)==len(set(ids))
    owners = {i:k for k,part in enumerate(parts) for i in part}
    for group in groups.values():
        assert len({owners[i] for i in group if i in owners})<=1


def test_frozen_groups():
    rows = corpus()
    groups, excluded, links = clusters(rows)
    split = verify()
    train, val, test = (split[k] for k in ('train','validation','test'))
    assert set(train+val+test)==set(rows)-excluded.keys()
    assert len(train)==622 and len(excluded)==2 and len(links)==2
    for part,n in [(val,20),(test,60)]:
        assert Counter(rows[i]['expectedCategory'] for i in part)==dict.fromkeys(CLASSES,n)
    check([train,val,test],groups)
    folds = [split[f'fold{i}'] for i in range(5)]
    check(folds,groups)
    assert set().union(*folds)==set(train+val)
    for label in CLASSES:
        sizes = [sum(rows[i]['expectedCategory']==label for i in f) for f in folds]
        assert max(sizes)-min(sizes)<=1


def test_leakage_guard():
    with pytest.raises(AssertionError):
        check([['a'],['a']],{})
    with pytest.raises(AssertionError):
        check([['a'],['b']],{'a':['a','b']})
    rows = corpus()
    a = rows['test_0266']
    b = rows['test_0306']
    assert len(clusters({'a':a,'b':b})[1])==1
    with pytest.raises(ValueError):
        clusters({'a':a,'b':dict(b,expectedCategory='conflict')})


def test_validation_policy_and_calibration():
    from experiments.five.fit import select, calibration
    rows = [(.95,True,False)]*30+[(.8,False,False)]*2
    assert select(rows)==.81
    assert select([(.99,True,True)]*40)==1.01
    assert select([(.99,True,False)]*29)==1.01
    assert calibration([(1.,True,False),(.5,False,True)])['ece']==.25
