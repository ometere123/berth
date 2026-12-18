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
        self.db.execute("INSERT INTO verification_grant_extensions VALUES ('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.',datetime('now'))")
        source=(ROOT/'apps/control-plane/src/index.ts').read_text()
        match=re.search(r"const sql=`(INSERT INTO verification_attempts[^\x60]+)`;",source)
        if not match: raise AssertionError('authoritative production reservation SQL not found')
        predicate=re.search(r"function scheduledApprovalActive\([^\n]+\)\{\s*return `([^`]+)`;",source)
        if not predicate or match.group(1).count('${approvalActive}') != 1:
            raise AssertionError('authoritative scheduled approval SQL not found')
        self.sql=match.group(1).replace('${approvalActive}',predicate.group(1).replace('${jobTable}','j'))
        if '${' in self.sql:
            raise AssertionError('unexpanded production SQL template')

    def tearDown(self): self.db.close()

    def reserve(self,ident,job='job-1',tokens=100):
        self.db.execute(
            "INSERT OR IGNORE INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at) "
            "VALUES(?,'owner','docs-assistance','RUNNING',?,datetime('now'))",
            (job,job),
        )
        values=(ident,'oss-20b',tokens,job,'workload-1','session-1',tokens,job,job,job,tokens,ident,job)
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

    def test_exact_portal_reconciliation_updates_effective_token_guard(self):
        for number in range(6):
            ident=f'unknown-{number}'
            self.assertEqual(self.reserve(ident,job=ident,tokens=16000),1)
            self.db.execute(
                "UPDATE verification_attempts SET state='UNKNOWN',provider_request_id=? WHERE id=?",
                ('gw-exact-123' if number==0 else None,ident),
            )
        self.db.commit()
        self.db.execute(
            """INSERT INTO verification_attempt_reconciliations
               (id,attempt_id,provider_request_id,configured_model,provider_outcome,actual_tokens,actual_model,
                provider_latency_ms,evidence_sha256,source,observed_at,recorded_at,actor_workspace_id,envelope_json)
               VALUES('recon-1','unknown-0','gw-exact-123','oss-20b','COMPLETED',2000,'oss-20b',81800,?,
                'OWNER_PORTAL_DETAIL_ATTESTATION','2026-12-16T10:00:00Z','now','owner','{}')""",
            ('a'*64,),
        )
        self.db.commit()
        self.assertEqual(self.reserve('after-reconcile',job='after-reconcile',tokens=16000),1)

    def test_authorized_extension_preserves_history_and_caps_at_100000(self):
        history=[('smoke-001',4096,'SUCCEEDED',116,200),('unknown-a',8423,'UNKNOWN',None,None),('unknown-b',12342,'UNKNOWN',None,None),('unknown-c',8671,'UNKNOWN',None,None),('unknown-d',12590,'UNKNOWN',None,None)]
        for ident,reserved,state,actual,http in history:
            self.db.execute("INSERT INTO verification_attempts(id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at) VALUES(?,'oss-20b','RESERVED',?,NULL,NULL,'2026-12-16',NULL)",(ident,reserved))
            self.db.execute("UPDATE verification_attempts SET state=?,actual_tokens=?,http_status=? WHERE id=?",(state,actual,http,ident))
        self.db.commit()
        before=self.db.execute("SELECT COUNT(*),SUM(COALESCE(actual_tokens,reserved_tokens)) FROM verification_attempts").fetchone()
        self.assertEqual(before,(5,42142))
        self.assertEqual(self.reserve('extension-a',job='extension-job-a',tokens=32000),1)
        self.assertEqual(self.reserve('extension-b',job='extension-job-b',tokens=25858),1)
        self.assertEqual(self.reserve('past-extension',job='extension-job-c',tokens=1),0)
        after=self.db.execute("SELECT COUNT(*),SUM(COALESCE(actual_tokens,reserved_tokens)) FROM verification_attempts").fetchone()
        self.assertEqual(after,(7,100000))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM verification_grant_extensions WHERE request_delta<>0").fetchone()[0],0)

    def test_attempt_extension_remains_zero(self):
        for number in range(30):
            self.db.execute("INSERT INTO verification_attempts(id,model,state,reserved_tokens,started_at) VALUES(?,'oss-20b','RESERVED',1,'now')",(f'prior-{number}',))
            self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id=?",(f'prior-{number}',))
        self.db.commit()
        self.assertEqual(self.reserve('request-31'),0)


class GrantExtensionMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript((ROOT/'apps/control-plane/migrations/0001_verification_grant.sql').read_text())
        self.db.executescript((ROOT/'apps/control-plane/migrations/0002_verification_guards.sql').read_text())
        self.db.execute("INSERT INTO verification_grant VALUES ('initial-2026-12-16',30,50000,'owner')")
        self.db.executescript((ROOT/'apps/control-plane/migrations/0012_authorized_grant_extension.sql').read_text())
        self.db.execute("INSERT INTO verification_grant_extensions VALUES ('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.','now')")

    def test_original_grant_is_unchanged_and_extension_is_auditable(self):
        self.assertEqual(self.db.execute('SELECT request_cap,token_cap FROM verification_grant').fetchone(),(30,50000))
        self.assertEqual(self.db.execute('SELECT request_delta,token_delta,authorization_ref FROM verification_grant_extensions').fetchone(),(0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE verification_grant_extensions SET token_delta=0")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM verification_grant_extensions")

    def test_no_unapproved_second_extension(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO verification_grant_extensions VALUES ('other','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.','now')")
