import unittest
from berth.benchmark import SCENARIOS, evaluate, report


class BenchmarkTests(unittest.TestCase):
    def test_all_strategies_use_identical_scenarios_and_verified_plans(self):
        output = report()
        self.assertEqual(len(output['scenarios']), len(SCENARIOS))
        for case in output['scenarios']:
            self.assertEqual([r['strategy'] for r in case['results']],
                             ['naive', 'historical_average', 'berth'])
            self.assertTrue(all(r['independently_verified'] for r in case['results']))
            self.assertTrue(all(r['requested'] == len(case['input']['deadlines']) for r in case['results']))

    def test_neutral_tie_and_pressure_violation_are_preserved(self):
        neutral = SCENARIOS[0]
        self.assertEqual({evaluate(neutral, method)['admitted'] for method in
                          ('naive', 'historical_average', 'berth')}, {3})
        pressure = SCENARIOS[1]
        self.assertGreater(evaluate(pressure, 'naive')['capacity_violations'], 0)
        self.assertEqual(evaluate(pressure, 'berth')['capacity_violations'], 0)

    def test_invalid_strategy_fails(self):
        with self.assertRaises(ValueError):
            evaluate(SCENARIOS[0], 'fabricated')
