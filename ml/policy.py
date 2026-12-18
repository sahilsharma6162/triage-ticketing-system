import re

LABELS = ["Technical Support", "Billing & Payments", "Account Access & Security", "Feature Request", "General Inquiry", "Shipping & Delivery", "Returns & Exchanges", "Privacy & Data"]

def urgency(text):
    if re.search(r'\b(breach|hacked|stolen|outage|fraud|unauthorized|data loss|down for everyone)\b', text, re.I):
        return 'high'
    if re.search(r'\b(suggestion|feature request|curious|wishlist)\b', text, re.I):
        return 'low'
    return 'medium'

def result(category, confidence, provider, text):
    if category not in LABELS or not 0 <= confidence <= 1:
        raise ValueError('Invalid prediction')
    return dict(category=category, confidence=confidence, provider=provider, urgency=urgency(text))
