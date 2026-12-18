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


def review_hint(text):
    patterns = [
        (7, r'\b(?:gdpr|ccpa|privacy|data subject|right to be forgotten|(?:delete|erase|export|remove|download|copy of) (?:all )?(?:my |our )?(?:personal |account )?(?:data|information|records))\b'),
        (6, r'\b(?:return (?:label|policy|window|request|shipping|authorization)|rma|(?:return|exchange|send back|swap) (?:my |our |the |a |an |this |these |your )?(?:order|product|purchase|size|goods|item|shoes|jacket|parcel|package|unit|device|shirt|headphones)|wrong size)\b'),
        (5, r'\b(?:shipping|shipment|courier|parcel|tracking (?:number|code|link)|delivery (?:date|address|status|delay)|track (?:my |the |this )?order|where is my order|(?:order|package) (?:was |is |has |hasn.t )?(?:late|delayed|missing|lost|never arrived|not arrived|delivered|arrived))\b'),
    ]
    matches = [LABELS[i] for i,pattern in patterns if re.search(pattern,text,re.I)]
    return matches[0] if matches else None
