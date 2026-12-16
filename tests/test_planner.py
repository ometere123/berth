import unittest
from berth.planner import Job, Window, Problem, plan, verify

class PlannerTests(unittest.TestCase):
    def test_priority_and_independent_verifier(self):
        p=Problem(4,1,(Job('high',0,4,2,{'requests':2},3),Job('low',0,4,2,{'requests':2},1)),(Window('requests',0,4,2),))
        result=plan(p)
        self.assertEqual(result['solver_status'],'OPTIMAL')
        self.assertEqual(set(result['schedule']),{'high'})
        self.assertEqual(verify(p,result['schedule']),[])
        self.assertTrue(verify(p,{'high':0,'low':0}))
        self.assertTrue(verify(p,{'high':3}))
    def test_rolling_boundary_and_already_used(self):
        p=Problem(4,2,(Job('a',0,2,1,{'r':1}),Job('b',1,4,1,{'r':1})),(Window('r',0,4,3),Window('r',0,2,1,1)))
        result=plan(p)
        self.assertNotIn('a',result['schedule'])
        self.assertGreaterEqual(result['schedule']['b'],2)
    def test_unknown_limit_fails_closed(self):
        p=Problem(3,1,(Job('a',0,3,1,{'tokens':5}),),())
        with self.assertRaises(ValueError): plan(p)
    def test_ineligible_and_overconsumed(self):
        p=Problem(2,1,(Job('a',0,2,1,{'r':1},eligible=False),),(Window('r',0,2,1,2),))
        self.assertEqual(plan(p)['solver_status'],'INFEASIBLE')
