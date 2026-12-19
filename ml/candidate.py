"""Read locally supplied research weights without deserializing Python objects."""
import math
import re
from collections import Counter


class LinearCandidate:
    def __init__(self, path, expected):
        import numpy as np
        with np.load(path, allow_pickle=False) as weight:
            self.labels = weight['labels'].tolist()
            self.lookup = {term:i for i,term in enumerate(weight['terms'].tolist())}
            self.idf = weight['idf']
            self.coef = weight['weights']
            self.bias = weight['intercept']
            self.temperature = float(weight['temperature'])
            self.threshold = float(weight['threshold'])
        if set(self.labels) != set(expected) or self.coef.shape != (len(expected),len(self.lookup)):
            raise ValueError('Incompatible candidate labels or dimensions')
        if self.temperature <= 0 or not 0 <= self.threshold <= 1.01:
            raise ValueError('Invalid calibration')
        if not all(np.isfinite(x).all() for x in [self.temperature,self.coef,self.bias,self.idf]):
            raise ValueError('Model contains non-finite values')

    def predict(self, text):
        import numpy as np
        words = re.findall(r'(?u)\b\w\w+\b',text.lower())
        counts = Counter(words)
        counts.update(a+' '+b for a,b in zip(words,words[1:]))
        values = {self.lookup[k]:1+math.log(v) for k,v in counts.items() if k in self.lookup}
        if not values:
            return None
        ids = list(values)
        x = np.array(list(values.values())) * self.idf[ids]
        z = (self.coef[:,ids] @ (x / np.linalg.norm(x)) + self.bias) / self.temperature
        p = np.exp(z-z.max())
        p /= p.sum()
        return {'label':self.labels[int(p.argmax())], 'score':float(p.max()), 'accepted':bool(p.max()>=self.threshold)}
