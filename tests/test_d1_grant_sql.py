import pathlib
import sqlite3
import unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class VerificationGrantTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        for name in ['0001_verification_grant.sql','0002_verification_guards.sql']:
            self.db.executescript((ROOT/'apps/control-plane/migrations'/name).read_text())
        self.db.execute("INSERT INTO verification_grant VALUES ('initial-2026-12-16',30,50000,'owner')")
    def insert(self,ident,model='oss-20b',tokens=4096):
        self.db.execute("INSERT INTO verification_attempts VALUES (?,?, 'RESERVED',?,NULL,NULL,'now',NULL)",(ident,model,tokens))
    def test_model_and_token_caps(self):
        with self.assertRaises(sqlite3.IntegrityError): self.insert('bad','gemma4')
        self.insert('one',tokens=49000)
        with self.assertRaises(sqlite3.IntegrityError): self.insert('two',tokens=1001)
        with self.assertRaises(sqlite3.IntegrityError): self.db.execute("DELETE FROM verification_attempts")
    def test_unknown_stays_reserved_and_success_settles(self):
        self.insert('one',tokens=49000)
        self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id='one'")
        with self.assertRaises(sqlite3.IntegrityError): self.insert('two',tokens=1001)
        with self.assertRaises(sqlite3.IntegrityError): self.db.execute("UPDATE verification_attempts SET state='SUCCEEDED', actual_tokens=10,http_status=200 WHERE id='one'")
    def test_grant_cannot_reset_by_duplicate(self):
        self.insert('one',tokens=1)
        with self.assertRaises(sqlite3.IntegrityError): self.insert('one',tokens=1)
