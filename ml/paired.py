"""Score locked predictions and optional independent human decisions."""
import json
import sys
from policy import LABELS
from pathlib import Path


def score(rows, reviews=None):
    keys = [r['id'] for r in rows]
    if len(keys) != len(set(keys)) or not rows:
        raise ValueError('Expected distinct nonempty ticket IDs')
    auto = [r for r in rows if r['auto']]
    pending = {r['id'] for r in rows if not r['auto']}
    if reviews is not None and set(reviews) != pending:
        raise ValueError('Provide exactly one decision per deferred ticket')
    labels = set(LABELS)
    if reviews is not None and any(v not in labels for v in reviews.values()):
        raise ValueError('Unexpected review category')

    def measure(subset, predict):
        correct = sum(predict(r) == r['expected'] for r in subset)
        return dict(n=len(subset), correct=correct, accuracy=correct/len(subset) if subset else None)

    return dict(distilbert_auto=measure(auto, lambda r: r['base']),
                hybrid_auto=measure(auto, lambda r: r['suggested']),
                distilbert_all=measure(rows, lambda r: r['base']),
                suggestions_all=measure(rows, lambda r: r['suggested']),
                deferred=len(pending),
                end_to_end=None if reviews is None else measure(
                    rows, lambda r: r['suggested'] if r['auto'] else reviews[r['id']]))


if __name__ == '__main__':
    print(json.dumps(score(*(json.loads(Path(p).read_text()) for p in sys.argv[1:]))))
