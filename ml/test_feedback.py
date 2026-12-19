import unittest
from prepare_feedback import prepare


class TestFeedback(unittest.TestCase):
    def test_holdout_and_approval(self):
        base=[dict(title='Original',description='Original example',expectedCategory='Technical Support')]
        pool=[dict(title=f'Example {i}',description=f'Issue {i}',expectedCategory='Technical Support',approvedForTraining=True) for i in range(50)]
        result,stats=prepare(base,pool+pool+[base[0],dict(pool[0],title='Original')])
        self.assertGreater(stats['added'],0)
        self.assertGreater(stats['reserved'],0)
        self.assertEqual(stats['excluded'],1)
        self.assertEqual(len(result),stats['added']+1)
        self.assertEqual(stats['duplicate'],stats['added']+1)
        self.assertEqual(base[0],result[0])

    def test_optional_tag_only_with_approved_valid_pair(self):
        base = [dict(title='Base',description='Original',expectedCategory='Technical Support')]
        rows = [dict(title=f'Example {i}',description=f'Issue {i}',expectedCategory='Technical Support',
                     approvedForTraining=True,subcategory='Outage') for i in range(10)]
        result,counts = prepare(base,rows+[dict(rows[0],subcategory='Charge'),dict(rows[0],approvedForTraining=False)])
        self.assertEqual(counts['excluded'],2)
        self.assertGreater(counts['added'],0)
        self.assertTrue(all(r.get('subcategory')=='Outage' for r in result[1:]))
