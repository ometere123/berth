import json
import pathlib
import sqlite3
import tempfile
import unittest
import jsonschema

ROOT = pathlib.Path(__file__).resolve().parents[1]


class MigrationAndContractTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        migrations = sorted((ROOT / 'apps/control-plane/migrations').glob('*.sql'))
        for migration in migrations:
            self.db.executescript(migration.read_text(encoding='utf-8'))

    def tearDown(self):
        self.db.close()

    def test_all_control_plane_migrations_apply_in_order(self):
        tables = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue({'workloads', 'workload_revisions', 'workload_profiles', 'verified_plans', 'schedules', 'schedule_queue_events', 'queue_dead_letters', 'demand_contracts', 'demand_contract_revisions', 'run_receipts', 'verification_attempts', 'verification_attempt_reconciliations', 'job_lease_renewals', 'auth_sessions'} <= tables)
        job_columns = {row[1] for row in self.db.execute('PRAGMA table_info(jobs)')}
        self.assertIn('lease_renewal_key', job_columns)
        columns = {row[1] for row in self.db.execute('PRAGMA table_info(workloads)')}
        self.assertTrue({'revision', 'manifest_json', 'intent', 'acceptance_criteria_json'} <= columns)
        profile_columns = {row[1] for row in self.db.execute('PRAGMA table_info(workload_profiles)')}
        self.assertTrue({'token_p95','legacy_token_p95','successful_token_p95','successful_sample_count','failure_count','model','revision_hash'} <= profile_columns)
        indexes = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='index'")}
        self.assertIn('workload_revisions_workspace_idempotency', indexes)
        self.assertIn('schedules_workspace_idempotency', indexes)

    def test_revocable_session_migration_bounds_lifetime_and_keeps_family_index(self):
        columns = {row[1] for row in self.db.execute('PRAGMA table_info(auth_sessions)')}
        self.assertTrue({'session_hash','family_id','workspace_id','membership_id','session_version',
                         'issued_at_ms','expires_at_ms','absolute_expires_at_ms','revoked_at'} <= columns)
        indexes = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='index'")}
        self.assertIn('auth_sessions_family', indexes)
        self.db.execute(
            "INSERT INTO auth_sessions(session_hash,family_id,workspace_id,session_version,issued_at_ms,expires_at_ms,absolute_expires_at_ms,created_at) "
            "VALUES('session-hash','family','owner',1,1000,2000,3000,'1970-01-01T00:00:01Z')"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO auth_sessions(session_hash,family_id,workspace_id,session_version,issued_at_ms,expires_at_ms,absolute_expires_at_ms,created_at) "
                "VALUES('invalid-session','family','owner',1,1000,4000,3000,'1970-01-01T00:00:01Z')"
            )

    def test_profile_migration_preserves_ambiguous_historical_percentile(self):
        # A pre-0016 profile cannot be silently treated as a reservation.
        old = sqlite3.connect(':memory:')
        for migration in sorted((ROOT / 'apps/control-plane/migrations').glob('*.sql')):
            if migration.name.startswith('0016_'):
                break
            old.executescript(migration.read_text(encoding='utf-8'))
        old.execute("INSERT INTO workload_profiles(id,workspace_id,workload_id,revision,version,status,sample_count,request_count,measured_tokens,reserved_tokens,success_count,unknown_count,updated_at) VALUES('p','owner','w',1,1,'MEASURED',1,1,100,190,1,0,'2026-12-16')")
        old.executescript((ROOT / 'apps/control-plane/migrations/0016_profile_semantics.sql').read_text())
        row = old.execute("SELECT status,legacy_token_p95,token_p95,reserved_tokens FROM workload_profiles WHERE id='p'").fetchone()
        self.assertEqual(row, ('HISTORICAL_UNVERIFIED', 190, None, 190))
        old.close()

    def test_profile_job_population_is_scoped_by_workload_revision_and_model(self):
        for job_id, workload, revision, model in (
            ('a','w1','hash-1','oss-20b'), ('b','w2','hash-1','oss-20b'),
            ('c','w1','hash-2','oss-20b'), ('d','w1','hash-1','qwen')):
            self.db.execute("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,revision_hash,created_at,payload_json) VALUES(?,'owner','docs-assistance','SUCCEEDED',?,?,'2026-12-16',?)",
                            (job_id, job_id, revision, json.dumps({'workload_id':workload,'model':model})))
        sql="SELECT id FROM jobs WHERE workspace_id=? AND revision_hash=? AND json_extract(payload_json,'$.workload_id')=? AND json_extract(payload_json,'$.model')=? AND state IN ('SUCCEEDED','FAILED','UNKNOWN_OUTCOME','CANCELED')"
        self.assertEqual(self.db.execute(sql,('owner','hash-1','w1','oss-20b')).fetchall(),[('a',)])

    def test_stale_fencing_token_cannot_persist_a_late_success(self):
        self.db.execute("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,fencing_token) VALUES('late','owner','docs-assistance','RUNNING','late','2026-12-16',2)")
        sql="UPDATE jobs SET state='SUCCEEDED',output_json=? WHERE id=? AND state='RUNNING' AND fencing_token=?"
        self.assertEqual(self.db.execute(sql,('{"answer":"old"}','late',1)).rowcount,0)
        self.assertEqual(self.db.execute("SELECT state,output_json FROM jobs WHERE id='late'").fetchone(),('RUNNING',None))
        self.assertEqual(self.db.execute(sql,('{"answer":"current"}','late',2)).rowcount,1)

    def test_job_lease_renewal_receipt_is_idempotent_per_fence(self):
        self.db.execute("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,fencing_token) VALUES('renew','owner','docs-assistance','RUNNING','renew','2026-12-18',7)")
        insert = "INSERT INTO job_lease_renewals(workspace_id,job_id,fencing_token,idempotency_key,lease_expires_at,created_at) VALUES(?,?,?,?,?,?)"
        row = ('owner','renew',7,'renewal-idempotency-key-0001','2026-12-18T12:08:00.000Z','2026-12-18T12:00:00Z')
        self.db.execute(insert, row)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(insert, row)
        # A new fencing generation is an independent lease and can use a fresh
        # idempotency key; an old generation cannot be replayed as the new one.
        self.db.execute(insert, ('owner','renew',8,'renewal-idempotency-key-0002','2026-12-18T12:16:00.000Z','2026-12-18T12:08:00Z'))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM job_lease_renewals WHERE job_id='renew'").fetchone()[0], 2)

    def test_pre_0022_backup_restore_preserves_unknown_hold_and_migrates_forward(self):
        # Exercise a recoverable pre-migration snapshot using disposable data.
        # This tests fixture restore and backward-compatible additive DDL; it is
        # not evidence of a hosted Cloudflare restore or a production backup.
        original = sqlite3.connect(':memory:')
        restored = None
        try:
            for migration in sorted((ROOT / 'apps/control-plane/migrations').glob('*.sql')):
                if migration.name.startswith('0022_'):
                    break
                original.executescript(migration.read_text(encoding='utf-8'))
            original.execute("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'ISOLATED_BACKUP_FIXTURE')")
            original.execute(
                "INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) "
                "VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,?,'2026-12-16')",
                ('Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.',),
            )
            original.execute(
                "INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,fencing_token) "
                "VALUES('backup-job','owner','docs-assistance','UNKNOWN_OUTCOME','backup-key','2026-12-18',4)"
            )
            original.execute(
                "INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,job_id,workload_id,session_id) "
                "VALUES('backup-attempt','owner','oss-20b','RESERVED',70628,NULL,NULL,'2026-12-18T12:00:00Z',NULL,'backup-job','docs-assistance','backup-session')"
            )
            original.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id='backup-attempt'")
            before = original.execute(
                "SELECT g.request_cap+COALESCE(SUM(e.request_delta),0), "
                "g.token_cap+COALESCE(SUM(e.token_delta),0), "
                "a.state,a.reserved_tokens,a.actual_tokens,j.state,j.fencing_token "
                "FROM verification_grant g LEFT JOIN verification_grant_extensions e ON e.grant_id=g.id "
                "JOIN verification_attempts a ON a.workspace_id='owner' AND a.id='backup-attempt' "
                "JOIN jobs j ON j.id=a.job_id WHERE g.id='initial-2026-12-16' GROUP BY g.id"
            ).fetchone()
            self.assertEqual(before, (30,100000,'UNKNOWN',70628,None,'UNKNOWN_OUTCOME',4))
            original.commit()

            with tempfile.TemporaryDirectory(prefix='berth-d1-backup-') as directory:
                backup_path = pathlib.Path(directory) / 'pre-0022.sqlite'
                backup = sqlite3.connect(backup_path)
                original.backup(backup)
                backup.close()

                # A rollback of application code to the pre-0022 query shape
                # remains compatible because the migration only adds fields.
                original.executescript((ROOT / 'apps/control-plane/migrations/0022_fenced_lease_renewals.sql').read_text())
                self.assertIn('lease_renewal_key', {r[1] for r in original.execute('PRAGMA table_info(jobs)')})
                self.assertEqual(original.execute("SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id='backup-attempt'").fetchone(), ('UNKNOWN',70628,None))
                old_query = "UPDATE jobs SET state='FAILED',error_code='RECOVERED_FIXTURE' WHERE id=? AND state='UNKNOWN_OUTCOME' AND fencing_token=?"
                self.assertEqual(original.execute(old_query, ('backup-job',4)).rowcount, 1)
                original.commit()

                snapshot = sqlite3.connect(backup_path)
                restored = sqlite3.connect(':memory:')
                snapshot.backup(restored)
                snapshot.close()
                self.assertNotIn('lease_renewal_key', {r[1] for r in restored.execute('PRAGMA table_info(jobs)')})
                self.assertEqual(restored.execute("SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id='backup-attempt'").fetchone(), ('UNKNOWN',70628,None))
                self.assertEqual(restored.execute("SELECT state,fencing_token FROM jobs WHERE id='backup-job'").fetchone(), ('UNKNOWN_OUTCOME',4))
                restored.executescript((ROOT / 'apps/control-plane/migrations/0022_fenced_lease_renewals.sql').read_text())
                self.assertIn('lease_renewal_key', {r[1] for r in restored.execute('PRAGMA table_info(jobs)')})
                after = restored.execute(
                    "SELECT g.request_cap+COALESCE(SUM(e.request_delta),0), "
                    "g.token_cap+COALESCE(SUM(e.token_delta),0), "
                    "a.state,a.reserved_tokens,a.actual_tokens,j.state,j.fencing_token "
                    "FROM verification_grant g LEFT JOIN verification_grant_extensions e ON e.grant_id=g.id "
                    "JOIN verification_attempts a ON a.workspace_id='owner' AND a.id='backup-attempt' "
                    "JOIN jobs j ON j.id=a.job_id WHERE g.id='initial-2026-12-16' GROUP BY g.id"
                ).fetchone()
                self.assertEqual(after, before)
        finally:
            original.close()
            if restored is not None:
                restored.close()

    def test_approval_requires_exact_hash_and_can_be_used_only_once(self):
        self.db.execute("INSERT INTO verified_plans(id,workspace_id,plan_hash,input_json,result_json,scope_json,state,created_at,expires_at) VALUES('plan','owner','hash','{}','{}','{}','VERIFIED','2026-12-16','2099-01-01')")
        approve="UPDATE verified_plans SET state='APPROVED' WHERE workspace_id='owner' AND id='plan' AND plan_hash=? AND state='VERIFIED' AND julianday(expires_at)>julianday('now')"
        self.assertEqual(self.db.execute(approve,('wrong',)).rowcount,0)
        self.assertEqual(self.db.execute(approve,('hash',)).rowcount,1)
        self.assertEqual(self.db.execute(approve,('hash',)).rowcount,0)

    def test_schedule_queue_outbox_deduplicates_wakeups_and_limits_states(self):
        values=('schedule-1','2026-12-17T00:00:00Z','2026-12-16T12:00:00Z','PENDING','2026-12-16T00:00:00Z')
        self.db.execute('INSERT INTO schedule_queue_events VALUES(?,?,?,?,?)',values)
        self.db.execute('INSERT OR IGNORE INTO schedule_queue_events VALUES(?,?,?,?,?)',('schedule-1','2026-12-17T00:00:00Z','2026-12-16T13:00:00Z','PENDING','2026-12-16T00:00:00Z'))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM schedule_queue_events').fetchone()[0],1)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE schedule_queue_events SET state='DELIVERED' WHERE schedule_id='schedule-1'")

    def test_schedule_queue_outbox_claim_is_single_winner(self):
        self.db.execute('INSERT INTO schedule_queue_events VALUES(?,?,?,?,?)', ('schedule-2','2026-12-17T00:00:00Z','2026-12-16T12:00:00Z','PENDING','2026-12-16T00:00:00Z'))
        claim = "UPDATE schedule_queue_events SET state='SENDING' WHERE schedule_id=? AND occurrence_at=? AND state='PENDING'"
        self.assertEqual(self.db.execute(claim, ('schedule-2','2026-12-17T00:00:00Z')).rowcount, 1)
        self.assertEqual(self.db.execute(claim, ('schedule-2','2026-12-17T00:00:00Z')).rowcount, 0)
        self.db.execute("UPDATE schedule_queue_events SET state='SENT' WHERE schedule_id='schedule-2'")
        self.assertEqual(self.db.execute("SELECT state FROM schedule_queue_events WHERE schedule_id='schedule-2'").fetchone()[0], 'SENT')

    def test_queue_dead_letter_is_durable_idempotent_and_replayable_only_by_state(self):
        values=('message-1','owner','berth-executions',20,'job-1',None,None,'{"job_id":"job-1"}','OPEN','2026-12-16T00:00:00Z',None,None)
        sql='INSERT INTO queue_dead_letters VALUES(?,?,?,?,?,?,?,?,?,?,?,?)'
        self.db.execute(sql,values)
        self.db.execute('INSERT OR IGNORE INTO queue_dead_letters VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',values)
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM queue_dead_letters').fetchone()[0],1)
        claim="UPDATE queue_dead_letters SET state='REPLAYING',replay_started_at='2026-12-16T00:01:00Z' WHERE workspace_id='owner' AND message_id='message-1' AND state='OPEN'"
        self.assertEqual(self.db.execute(claim).rowcount,1)
        self.assertEqual(self.db.execute(claim).rowcount,0)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE queue_dead_letters SET state='DROPPED' WHERE message_id='message-1'")

    def test_generated_workload_contract_shape_is_valid_and_strict(self):
        now = '2026-12-16T00:22:00Z'
        pack = 'berth:docs-assistance:v1'
        manifest = {
            'schema_version': '1.0', 'mode': 'LIVE', 'workload_id': 'w-test', 'revision': 1,
            'title': 'Documentation assistance', 'adapter_id': 'docs-assistance', 'adapter_version': '1.0.0',
            'input_fingerprint': 'a' * 64, 'required_capabilities': ['text'],
            'allowed_providers': ['cortensor'], 'allowed_model_aliases': ['oss-20b', 'qwen'],
            'priority': 'NORMAL', 'deadline_ms': 120000, 'hard_deadline': False,
            'recurrence': {'kind': 'ONCE', 'interval_ms': None, 'cron': None, 'timezone': 'UTC', 'dst_policy': 'SKIP', 'start_at': now, 'end_at': None},
            'acceptance_checks': [
                {'check_id': 'typed-schema', 'check_type': 'SCHEMA_VALID', 'configuration_ref': pack},
                {'check_id': 'source-citations', 'check_type': 'SOURCE_CITATIONS_VALID', 'configuration_ref': pack},
            ],
            'max_resources': [
                {'dimension': 'REQUESTS', 'value': 8, 'source': 'DECLARED', 'missing_reason': None, 'evidence_refs': ['berth:runtime-policy:v1']},
                {'dimension': 'TOTAL_TOKENS', 'value': 32000, 'source': 'DECLARED', 'missing_reason': None, 'evidence_refs': ['berth:runtime-policy:v1']},
            ],
            'privacy_class': 'WORKSPACE_PRIVATE',
        }
        schema = json.loads((ROOT / 'BERTH_Builder_Package/contracts/workload_manifest.schema.json').read_text())
        validator = jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker())
        self.assertEqual(list(validator.iter_errors(manifest)), [])
        self.assertTrue(list(validator.iter_errors({**manifest, 'intent': 'free text outside the contract'})))
