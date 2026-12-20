import unittest
from paired import score


class PairedTest(unittest.TestCase):
    def test_no_imputed_review(self):
        rows = [dict(id='a', expected='Technical Support', base='Technical Support', suggested='Technical Support', auto=True),
                dict(id='b', expected='General Inquiry', base='Technical Support', suggested='Technical Support', auto=False)]
        self.assertIsNone(score(rows)['end_to_end'])
        self.assertEqual(score(rows, {'b':'General Inquiry'})['end_to_end']['correct'], 2)
        self.assertEqual(score(rows, {'b':'Technical Support'})['end_to_end']['correct'], 1)
        for bad in [{}, {'a':'Technical Support'}, {'b':'unknown'}]:
            with self.assertRaises(ValueError):
                score(rows, bad)
