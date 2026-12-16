import pathlib
import re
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


class ProductionReservationQueryTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        for migration in sorted((ROOT/'apps/control-plane/migrations').glob('*.sql')):
            self.db.executescript(migration.read_text())
        self.db.execute("INSERT INTO verification_grant VALUES ('initial-2026-12-16',30,50000,'owner')")
        source=(ROOT/'apps/control-plane/src/index.ts').read_text()
        match=re.search(r"const sql=`(INSERT INTO verification_attempts[^\x60]+)`;",source)
        if not match: raise AssertionError('authoritative production reservation SQL not found')
        self.sql=match.group(1)

    def tearDown(self): self.db.close()

    def reserve(self,ident,job='job-1',tokens=100):
        values=(ident,'oss-20b',tokens,job,'workload-1','session-1',tokens,job,job,tokens,ident,job)
        cursor=self.db.execute(self.sql,values)
        self.db.commit()
        return cursor.rowcount

    def test_one_active_or_unknown_transport_attempt_per_job(self):
        self.assertEqual(self.reserve('attempt-1'),1)
        self.assertEqual(self.reserve('attempt-race'),0)
        self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id='attempt-1'")
        self.db.commit()
        self.assertEqual(self.reserve('attempt-after-unknown'),0)
        self.assertEqual(self.reserve('other-job',job='job-2'),1)

    def test_successful_settlement_allows_next_sequential_sdk_call(self):
        self.assertEqual(self.reserve('attempt-1'),1)
        self.db.execute("UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=52,http_status=200 WHERE id='attempt-1'")
        self.db.commit()
        self.assertEqual(self.reserve('attempt-2'),1)
