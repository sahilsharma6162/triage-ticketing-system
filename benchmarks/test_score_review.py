"""DUMMY ONLY. No fixture ticket, export or model output is used."""
import unittest
from score_review import LABELS, agreement, metrics, unique


class DummyReviewTests(unittest.TestCase):
    def setUp(self):
        a, b = LABELS[:2]
        self.ref = dict(dummy1=a, dummy2=a, dummy3=b, dummy4=b)
        self.other = dict(dummy1=a, dummy2=b, dummy3=b, dummy4=b)

    def test_dummy_scores(self):
        report = metrics(self.ref, self.other, 2, 1)
        self.assertEqual(report['review_accuracy'], .75)
        self.assertEqual(report['end_to_end_accuracy'], 4/6)
        group = report['deferred_by_reference'][LABELS[0]]
        self.assertEqual((group['precision'], group['recall'], group['f1']), (1, .5, 2/3))
        self.assertIsNone(report['deferred_by_reference'][LABELS[2]]['f1'])

    def test_dummy_agreement(self):
        r = agreement(self.ref, self.other)
        self.assertEqual((r['percentage'], r['cohen_kappa'], r['disagreements']), (75, .5, 1))
        same = dict(dummy1=LABELS[0])
        self.assertIsNone(agreement(same, same)['cohen_kappa'])

    def test_dummy_invalid(self):
        with self.assertRaises(ValueError):
            metrics(self.ref, {}, 2, 1)
        with self.assertRaises(ValueError):
            metrics(self.ref, dict(self.other, dummy1='bad'), 2, 1)
        with self.assertRaises(ValueError):
            unique([('dummy1', 'x'), ('dummy1', 'x')])
