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


def evaluate(path, second=None):
    data = Path('data/test-tickets.json').read_bytes()
    if hashlib.sha256(data).hexdigest() != '3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9':
        raise ValueError('Fixture changed')
    expected = {}
    for row in json.loads(data):
        if row['id'] in DEFERRED:
            key = hashlib.sha256(json.dumps([row['title'], row['description']]).encode()).hexdigest()
            expected[key] = row['expectedCategory']
    answers = json.loads(path.read_text(), object_pairs_hook=unique)
    if len(expected) != 27 or not isinstance(answers, dict) or answers.keys() != expected.keys():
        raise ValueError('Expected a decision for each of the 27 frozen cases')
    if any(label not in LABELS for label in answers.values()):
        raise ValueError('Invalid category')
    correct = sum(expected[key] == label for key, label in answers.items())
    report = dict(reviewed=27, review_correct=correct, automatic_correct=159,
                total=195, end_to_end_accuracy=(159+correct)/195)


    report['deferred_by_reference'] = {}
    for label in LABELS:
        keys = [k for k in expected if expected[k] == label]
        if keys:
            hits = sum(answers[k] == label for k in keys)
            report['deferred_by_reference'][label] = dict(n=len(keys), correct=hits, recall=hits/len(keys))
    if second is not None:
        if path.samefile(second):
            raise ValueError('Use two independent files')
        report['second_reviewer'] = evaluate(second)
        other = json.loads(second.read_text(), object_pairs_hook=unique)
        matches = sum(answers[k] == other[k] for k in answers)
        report['agreement'] = dict(matches=matches, total=len(answers), rate=matches/len(answers))
    return report


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('first', type=Path)
    parser.add_argument('second', type=Path, nargs='?')
    args = parser.parse_args()
    print(json.dumps(evaluate(args.first, args.second), indent=2))
