import api
from fastapi.testclient import TestClient
from types import SimpleNamespace
client = TestClient(api.app)
ticket = {'title':'My account','description':'My account was hacked'}

def test_high(monkeypatch):
    monkeypatch.setattr(api,'classifier',lambda *a,**k:[dict(label='Account Access & Security',score=.97)])
    data = client.post('/predict',json=ticket).json()
    assert data['urgency']=='high' and data['provider']=='distilbert'

def test_review(monkeypatch):
    monkeypatch.setattr(api,'classifier',None)
    monkeypatch.delenv('OLLAMA_URL',raising=False)
    assert client.post('/predict',json=ticket).json()['confidence']==0
    assert client.post('/predict',json={}).status_code==422

def test_qwen(monkeypatch):
    monkeypatch.setattr(api,'classifier',lambda *a,**k:[dict(label='General Inquiry',score=.6)])
    monkeypatch.setenv('OLLAMA_URL','http://example.invalid')
    monkeypatch.setattr(api.httpx,'post',lambda *a,**k: SimpleNamespace(raise_for_status=lambda:None,json=lambda:{'response':'{"category":"Privacy & Data"}'}))
    data=client.post('/predict',json=ticket).json()
    assert data['category']=='Privacy & Data' and data['confidence']==0


def test_unseen_intent_overrides_confident_closed_set_prediction(monkeypatch):
    monkeypatch.setattr(api,'classifier',lambda *a,**k:[dict(label='General Inquiry',score=.999)])
    monkeypatch.delenv('OLLAMA_URL',raising=False)
    for text,label in [('Where is my order?',api.LABELS[5]),('Can I return this item?',api.LABELS[6]),('Please erase my personal data',api.LABELS[7])]:
        data=client.post('/predict',json={'title':'Help','description':text}).json()
        assert data['provider']=='manual-review' and data['category']==label and data['confidence']==0
    for text in ['Return value is undefined','Package manager crashes','Track usage by region']:
        assert client.post('/predict',json={'title':'Help','description':text}).json()['provider']=='distilbert'


def test_uncertain_branch_uses_qwen_even_for_confident_closed_set(monkeypatch):
    monkeypatch.setattr(api,'classifier',lambda *a,**k:[dict(label='Billing & Payments',score=.99)])
    monkeypatch.setenv('OLLAMA_URL','http://example.invalid')
    monkeypatch.setattr(api.httpx,'post',lambda *a,**k: SimpleNamespace(raise_for_status=lambda:None,json=lambda:{'response':'{"category":"Shipping & Delivery"}'}))
    data=client.post('/predict',json={'title':'Delayed parcel','description':'My card has been charged.'}).json()
    assert data['provider']=='qwen-review' and data['category']=='Shipping & Delivery'
