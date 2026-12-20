"""Authored regression scenarios, separate from training and test metrics."""
from collections import Counter
import json
from fastapi.testclient import TestClient
from api import app
from policy import LABELS

cases = [
    (0,'Blank screen','The editor crashes every time I open a project.'),
    (0,'Export error','PDF generation fails with HTTP 500 in Chrome.'),
    (1,'Extra charge','My card was billed twice for this month.'),
    (1,'Invoice','Please send a receipt for the annual subscription.'),
    (2,'Sign in','I lost my authenticator and cannot access my account.'),
    (2,'Suspicious activity','Someone hacked my account and changed the password.'),
    (3,'New feature','Could you add a keyboard shortcut for archiving a task?'),
    (3,'Suggestion','I would like a dark theme for the dashboard.'),
    (4,'Opening times','When can I contact your team on Sundays?'),
    (4,'Company information','Where is your registered office?'),
    (5,'Late parcel','I paid last week but my order is missing.'),
    (5,'Logistics','Can I change the delivery address before dispatch?'),
    (6,'Incorrect fit','Please help me exchange this jacket for a bigger one.'),
    (6,'Unwanted purchase','How do I send back the headphones and get a return label?'),
    (7,'Personal records','How can I obtain a copy of my personal information?'),
    (7,'GDPR','Please erase all my personal data from your servers.')
]

def run():
    client=TestClient(app)
    health=client.get('/health').json()
    assert health['distilbert'] and health['ollama_configured']
    outcomes=[]
    for i,title,description in cases:
        response=client.post('/predict',json=dict(title=title,description=description))
        response.raise_for_status()
        data=response.json()
        auto=data['provider']=='distilbert'
        assert not (auto and i>=5),title
        if not auto:
            assert data['provider']=='qwen-review' and data['confidence']==0
        outcomes.append(dict(case_id=f"scenario-{len(outcomes)+1:02}",expected=LABELS[i],actual=data['category'],provider=data['provider']))
    assert len(set(r['provider'] for r in outcomes))==2
    summary=dict(routes=dict(Counter(r['provider'] for r in outcomes)),matches=sum(r['expected']==r['actual'] for r in outcomes),cases=outcomes)
    print('hybrid',json.dumps(summary))

if __name__=='__main__':
    run()
