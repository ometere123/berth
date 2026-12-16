import sqlite3
import unittest
from berth.budget import initialize,reserve,settle,mark_unknown
class BudgetTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:'); initialize(self.db)
        self.db.execute("INSERT INTO grants(id,requests,tokens,expires_at) VALUES ('g',2,100,'2030-01-01T00:00:00Z')"); self.db.commit()
    def test_unknown_holds_and_idempotency(self):
        self.assertTrue(reserve(self.db,'g','a',1,60,'2029-01-01T00:00:00Z'))
        self.assertFalse(reserve(self.db,'g','a',1,60,'2029-01-01T00:00:00Z'))
        mark_unknown(self.db,'a')
        with self.assertRaises(ValueError): reserve(self.db,'g','b',1,50,'2029-01-01T00:00:00Z')
        settle(self.db,'a',1,30)
        self.assertTrue(reserve(self.db,'g','b',1,50,'2029-01-01T00:00:00Z'))
    def test_expiry_and_conflict(self):
        with self.assertRaises(ValueError): reserve(self.db,'g','x',1,1,'2030-01-01T00:00:00Z')
        reserve(self.db,'g','x',1,1,'2029-01-01T00:00:00Z')
        with self.assertRaises(ValueError): reserve(self.db,'g','x',1,2,'2029-01-01T00:00:00Z')
