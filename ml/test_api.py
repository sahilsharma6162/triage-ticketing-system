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
