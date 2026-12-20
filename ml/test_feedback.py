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
