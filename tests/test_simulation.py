import unittest
from berth.simulation import simulate
class SimulationTests(unittest.TestCase):
    def test_queue_and_deadline(self):
        r=simulate(arrivals=[0,0,0],servers=1,duration=2,deadline=4)
        self.assertEqual((r['succeeded'],r['missed_deadlines'],r['attempts']),(3,1,3))
    def test_seed_and_retry(self):
        args=dict(arrivals=[0,1,2],servers=1,duration=1,deadline=20,seed=42,failure_probability=.5,retry_limit=2)
        self.assertEqual(simulate(**args),simulate(**args))
    def test_outage(self):
        r=simulate(arrivals=[1],servers=1,duration=2,deadline=3,outage=[(0,5)])
        self.assertEqual(r['results'][0]['finished'],7)
        self.assertEqual(r['missed_deadlines'],1)
