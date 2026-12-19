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


def test_dummy_bootstrap():
    from experiments.five.score import bootstrap
    rows = [dict(group=i,expected=c,base=c,majority=CLASSES[0],logistic=c,
                 auto=i>0,qwen='dummy',suggested=c if i else 'dummy') for i,c in enumerate(CLASSES)]
    result = bootstrap(rows,50)
    assert result['base']['ci95']==[1.,1.]
    assert result['suggested']['value']==.8
    assert result['review_qwen']['value']==0
    assert result['base_macro_f1']['value']==1
    assert bootstrap(rows[1:],5)['review_base']['ci95'] is None


def test_dummy_prediction_alignment(tmp_path):
    from experiments.five.score import read
    path = tmp_path/'dummy.jsonl'
    path.write_text('{"id":"dummy-a"}\n{"id":"dummy-b"}\n')
    assert len(read([path],['dummy-b','dummy-a']))==2
    with pytest.raises(ValueError):
        read([path,path],['dummy-b','dummy-a'])
    with pytest.raises(ValueError):
        read([path],['dummy-a'])


def test_train_only_audit():
    from experiments.five.audit import sample
    rows = sample()
    assert len({r['id'] for r in rows})==250
    assert Counter(r['expectedCategory'] for r in rows)==dict.fromkeys(CLASSES,50)
    assert {r['id'] for r in rows}<=set(verify()['train'])


def test_dummy_blind_review():
    from experiments.five.review import agreement, draw, render, score
    rows = {f'dummy{i}':dict(title='DUMMY',description='DUMMY </script>',expectedCategory=CLASSES[i%5])
            for i in range(215)}
    public,key = draw(list(rows),'0'*101+'1'*114,rows)
    assert len(public)==len(key)==200
    assert all(set(r)=={'id','title','description'} for r in public)
    html = render(public)
    assert 'max="200"' in html and 'DUMMY </script>' not in html and 'expectedCategory' not in html
    a = {k:y for k,(y,_) in key.items()}
    b = dict(a)
    b[public[0]['id']] = CLASSES[(CLASSES.index(a[public[0]['id']])+1)%5]
    assert score(key,b)['sample']['accuracy']==199/200
    assert agreement(a,b)['disagreements']==1
    assert agreement(a,b)['cohen_kappa']<1
    with pytest.raises(ValueError):
        score(key,{})
