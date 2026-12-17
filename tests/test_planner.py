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

    def test_portal_token_windows_with_unknown_holds(self):
        jobs=(Job('fits',0,2,1,{'total_tokens':1000,'requests':1},2),
              Job('over',0,2,1,{'total_tokens':1001,'requests':1},1))
        windows=(Window('total_tokens',0,2,200_000,199_000),
                 Window('total_tokens',0,2,2_000_000,1_999_000),
                 Window('requests',0,2,30,5))
        p=Problem(2,2,jobs,windows)
        result=plan(p)
        self.assertEqual(set(result['schedule']),{'fits'})
        self.assertEqual(verify(p,result['schedule']),[])
        self.assertTrue(verify(p,{'fits':0,'over':0}))

    def test_distinct_rolling_windows(self):
        p=Problem(3,1,(Job('early',0,1,1,{'tokens':10},2),Job('late',1,3,1,{'tokens':10}),),
                  (Window('tokens',0,2,10),Window('tokens',1,3,10),Window('tokens',0,3,20)))
        result=plan(p)
        self.assertEqual(set(result['schedule']),{'early','late'})
        self.assertEqual(result['schedule']['late'],2)

    def test_resource_bounds_and_negative_inputs(self):
        base=Job('a',0,1,1,{'tokens':1})
        for bad in (Problem(1,1,(base,),(Window('tokens',0,1,10_000_001),)),
                    Problem(1,1,(Job('a',0,1,1,{'requests':-1}),),(Window('requests',0,1,1),)),
                    Problem(1,1,(Job('a',0,1,1,{'tokens':10_000_001}),),(Window('tokens',0,1,10),)),
                    Problem(1,1,(Job('a',0,1,1,{'tokens':1},priority=1_000_000_001),),(Window('tokens',0,1,10),))):
            with self.assertRaises(ValueError): plan(bad)
