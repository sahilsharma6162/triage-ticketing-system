"""Score the frozen December review set against run 50332489733."""
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'ml'))
from policy import LABELS

DEFERRED = ["test_19","test_24","test_0027","test_0040","test_0082","test_0116","test_0152","test_0164","test_0415","test_0484","test_0517","test_0544","test_0568","test_0574","test_0601","test_0620","test_0744","test_0755","test_0826","test_0834","test_0846","test_0851","test_0915","test_0975","test_0976","test_0990","test_1010"]


def unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError('Repeated decision key')
    return result


def metrics(expected, answers, automatic_n, automatic_correct):
    if not expected or set(answers) != set(expected):
        raise ValueError('Expected one decision per case')
    if any(v not in LABELS for v in answers.values()):
        raise ValueError('Invalid category')
    n = len(expected)
    correct = sum(answers[k] == v for k, v in expected.items())
    counts = {}
    for name in LABELS:
        support = sum(v == name for v in expected.values())
        predicted = sum(v == name for v in answers.values())
        hits = sum(v == name == answers[k] for k, v in expected.items())
        counts[name] = dict(n=support, predicted=predicted, correct=hits,
                            precision=hits/predicted if predicted else None,
                            recall=hits/support if support else None,
                            f1=2*hits/(support+predicted) if support+predicted else None)
    return dict(reviewed=n, review_correct=correct, review_accuracy=correct/n,
                automatic_correct=automatic_correct, automatic_n=automatic_n,
                total=automatic_n+n, end_to_end_accuracy=(automatic_correct+correct)/(automatic_n+n),
                deferred_by_reference=counts)


def agreement(a, b):
    if not a or set(a) != set(b):
        raise ValueError('Reviewers must cover identical cases')
    n = len(a)
    hits = sum(v == b[k] for k, v in a.items())
    chance = sum(list(a.values()).count(label)*list(b.values()).count(label) for label in LABELS)
    return dict(matches=hits, disagreements=n-hits, total=n, rate=hits/n,
                percentage=100*hits/n,
                cohen_kappa=(n*hits-chance)/(n*n-chance) if chance != n*n else None,
                policy='One disagreement per unequal label pair. Each reviewer is scored separately against the fixture. No tie-breaking or pooling.')


def read_answers(path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() == '367fd6f0efb28de051c3c80af9023545d29dfd5132fd752eee93be0c59716245':
        raise ValueError('Known Claude simulation export. Excluded from human scoring.')
    result = json.loads(raw, object_pairs_hook=unique)
    if not isinstance(result, dict):
        raise ValueError('Expected an exported object')
    return result


def evaluate(path, second=None):
    data = Path('data/test-tickets.json').read_bytes()
    if hashlib.sha256(data).hexdigest() != '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9':
        raise ValueError('Fixture changed')
    expected = {}
    for row in json.loads(data):
        if row['id'] in DEFERRED:
            key = hashlib.sha256(json.dumps([row['title'], row['description']]).encode()).hexdigest()
            expected[key] = row['expectedCategory']
    if len(expected) != 27:
        raise ValueError('Frozen review set changed')
    first = read_answers(path)
    report = metrics(expected, first, 168, 159)
    if second is not None:
        if path.samefile(second):
            raise ValueError('Use two independent files')
        other = read_answers(second)
        report['second_reviewer'] = metrics(expected, other, 168, 159)
        report['agreement'] = agreement(first, other)
    return report


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('first', type=Path)
    parser.add_argument('second', type=Path, nargs='?')
    args = parser.parse_args()
    print(json.dumps(evaluate(args.first, args.second), indent=2))
