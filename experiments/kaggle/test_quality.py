import unittest
from quality import clean,components,structured,text_rows,FIELDS

class QualityTests(unittest.TestCase):
    def test_clean(self):
        s=clean("Can't access a@b.com on https://test.org. Order 123456, HTTP 404")
        self.assertIn('not',s)
        self.assertIn('404',s)
        self.assertNotIn('123456',s)
        self.assertNotIn('test',s)
        self.assertEqual(clean(None),'')
    def test_groups(self):
        a='a b c d e f g h i j k l m n o p q r'
        g=components([a,'z'+a,'other','other','distinct'],['a','b','b','c','d'])
        self.assertEqual(len(set(g)),2)
        self.assertEqual(g[0],g[3])
    def test_input_contract(self):
        row=dict.fromkeys(FIELDS,'0')
        row.update(company_id='A',ticket_id='1',priority='low',priority_cat='999')
        valid,counts=structured([row,row,dict(row,ticket_id='2',error_rate_pct='nan'),dict(row,ticket_id='3',data_loss_flag='2')])
        self.assertEqual(valid,[('A',(0.,)*6,'low')])
        self.assertEqual(counts['out_of_range'],2)
        self.assertFalse(structured([row,dict(row,priority='high')])[0])
    def test_conflicts_and_target_leakage(self):
        r={'Ticket Subject':'a','Ticket Description':'same body','Ticket Type':'technical issue','Ticket Priority':'Critical','Resolution':'private'}
        groups,_=text_rows([r,{**r,'Ticket Priority':'low'}])
        self.assertEqual(groups[('a','same body')],{('technical issue','high'),('technical issue','low')})
