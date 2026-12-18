"""Test the actual D1 aggregation SQL and additive workspace constraints."""

import json
import pathlib
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class WorkspaceTenancyTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        for migration in sorted((ROOT / "apps/control-plane/migrations").glob("*.sql")):
            self.db.executescript(migration.read_text(encoding="utf-8"))
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        section = worker[worker.index("if(path==='/api/v1/operator/demand'"):]
        match = re.search(r"const sql=`(.*?)`;", section, re.S)
        self.assertIsNotNone(match)
        self.sql = match.group(1)

    def tearDown(self):
        self.db.close()

    def add_contract(self, workspace, number=1, *, opt_in=True, expired=False, withdrawn=False, source="ISOLATED_TEST", founder=None, source_contract_id=None, demand_basis="DECLARED"):
        self.db.execute(
            "INSERT OR IGNORE INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES(?,?,?,?,?)",
            (workspace, workspace, founder or f"principal-{workspace}", source, "2026-12-17"),
        )
        body = {
            # Operator aggregation intentionally includes only contracts whose
            # data mode is LIVE. The SQLite fixture is isolated; this flag is
            # only to exercise that production filter against local rows.
            "mode": "LIVE",
            "contract_id": source_contract_id or f"{workspace}-{number}",
            "demand_basis": demand_basis,
            "provider_constraints": ["cortensor"], "required_capabilities": ["text"],
            "consent_scope": "AGGREGATE_ONLY" if opt_in else "PRIVATE",
            "buckets": [{"requested_runs": 2, "resource_envelope": [
                {"dimension": "REQUESTS", "value": 2},
                {"dimension": "TOTAL_TOKENS", "value": 6000},
            ]}],
        }
        self.db.execute(
            "INSERT INTO demand_contracts(id,workspace_id,revision,body_json,body_sha256,consented_at,created_at,expires_at,withdrawn_at) VALUES(?,?,?,?,?,?,?,?,?)",
            (f"{workspace}-{number}", workspace, 1, json.dumps(body), f"hash-{workspace}-{number}",
             "2026-12-17", f"2026-12-{17+number:02d}", "2020-01-01" if expired else "2099-01-01",
             "2026-12-18" if withdrawn else None),
        )

    def test_five_distinct_workspaces_and_principals_aggregate_without_duplicates(self):
        for n in range(1, 6):
            self.add_contract(f"w{n}")
        self.add_contract("w1", 2)  # an identical declaration cannot double count
        rows = self.db.execute(self.sql).fetchall()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0], ("ISOLATED_TEST", "cortensor", "text", 5, 5, 10, 30000))

    def test_withdrawal_expiry_private_consent_and_disabled_workspace_suppress(self):
        for n in range(1, 5):
            self.add_contract(f"w{n}")
        self.add_contract("withdrawn", withdrawn=True)
        self.add_contract("expired", expired=True)
        self.add_contract("private", opt_in=False)
        self.add_contract("disabled")
        self.db.execute("UPDATE workspaces SET disabled_at='2026-12-18' WHERE id='disabled'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])

    def test_distinct_principal_and_source_floor(self):
        for n in range(1, 6):
            self.add_contract(f"w{n}")
        self.db.execute("UPDATE workspaces SET founder_principal_id='principal-w1' WHERE id='w5'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])
        self.db.execute("UPDATE workspaces SET founder_principal_id='principal-w5',source='OWNER_MANAGED' WHERE id='w5'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])

    def test_imported_copies_and_non_declared_data_cannot_create_an_eligible_cohort(self):
        for n in range(1, 5):
            self.add_contract(f"w{n}")
        self.add_contract("copied", source_contract_id="w1-1")
        self.add_contract("observed", demand_basis="OBSERVED")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])
        self.add_contract("w5")
        self.assertEqual(self.db.execute(self.sql).fetchall(),
                         [("ISOLATED_TEST", "cortensor", "text", 5, 5, 10, 30000)])

    def test_self_service_workspaces_do_not_count_as_independent_organizations(self):
        for n in range(1, 7):
            self.add_contract(f"self-service-{n}")
            self.db.execute("UPDATE workspaces SET registration_mode='SELF_SERVICE' WHERE id=?", (f"self-service-{n}",))
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])

    def test_membership_constraints_and_owner_seed(self):
        row = self.db.execute("SELECT id,founder_principal_id,source FROM workspaces WHERE id='owner'").fetchone()
        self.assertEqual(row, ("owner", "legacy-owner", "LEGACY_OWNER"))
        self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m1','owner','a','viewer','hash-a','2026-12-17')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m2','owner','b','viewer','hash-a','2026-12-17')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m3','owner','c','administrator','hash-c','2026-12-17')")

    def test_new_workspaces_start_with_zero_independent_execution_budget(self):
        for workspace in ('developer-a', 'developer-b'):
            self.db.execute(
                "INSERT INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES(?,?,?,'OWNER_MANAGED','2026-12-17')",
                (workspace, workspace, f'principal-{workspace}'),
            )
            self.db.execute(
                "INSERT INTO workspace_execution_budgets(workspace_id,updated_at,updated_by) VALUES(?,'2026-12-17','test')",
                (workspace,),
            )
        rows = self.db.execute(
            "SELECT workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed FROM workspace_execution_budgets ORDER BY workspace_id"
        ).fetchall()
        self.assertEqual(rows, [('developer-a', 0, 0, 0, 0), ('developer-b', 0, 0, 0, 0)])

    def test_attempt_usage_and_unknown_holds_are_workspace_scoped(self):
        self.db.execute("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'OWNER_AUTHORIZED')")
        self.db.execute("INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.','2026-12-16')")
        for workspace in ('developer-a', 'developer-b'):
            self.db.execute(
                "INSERT INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES(?,?,?,'OWNER_MANAGED','2026-12-17')",
                (workspace, workspace, f'principal-{workspace}'),
            )
            self.db.execute(
                "INSERT INTO workspace_execution_budgets(workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by) VALUES(?,2,1000,1,1,'2026-12-17','owner')",
                (workspace,),
            )
            consent_id = f'consent-{workspace}'
            self.db.execute(
                "INSERT INTO workspace_provider_consents(id,workspace_id,principal_id,request_cap,token_cap,provider_plan_attestation,accepts_provider_billing_risk,consent_execution,consent_version,created_at) VALUES(?,?,?,2,1000,'FREE',1,1,'test-consent-v1','2026-12-17')",
                (consent_id, workspace, f'principal-{workspace}'),
            )
            self.db.execute(
                "UPDATE workspace_execution_budgets SET provider_billing_acknowledged=1,execution_consent_at='2026-12-17',execution_consent_id=?,provider_plan_attestation='FREE',provider_entitlement_status='USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED' WHERE workspace_id=?",
                (consent_id, workspace),
            )
            self.db.execute(
                "INSERT INTO workspace_cortensor_credentials(workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,eligible_models_json,verified_at,enabled,created_at,updated_at) VALUES(?,?,'cipher','nonce','salt','[\"oss-20b\",\"qwen\"]','2026-12-17',1,'2026-12-17','2026-12-17')",
                (workspace, f'keyed-fingerprint-{workspace}'),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO workspace_cortensor_credentials(workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,eligible_models_json,verified_at,enabled,created_at,updated_at) VALUES('developer-b','keyed-fingerprint-developer-a','cipher','nonce','salt','[\"oss-20b\"]','2026-12-17',1,'2026-12-17','2026-12-17')"
            )
        # A nearly exhausted owner grant remains owner-scoped; developer
        # workspace reservations are still allowed against their own budgets.
        owner_holds = [16000] * 6 + [3000]
        for number, held_tokens in enumerate(owner_holds, start=1):
            attempt_id = f'owner-old-{number}'
            self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES(?,'owner','oss-20b','RESERVED',?,'2026-12-16')", (attempt_id, held_tokens))
            self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id=?", (attempt_id,))
        self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('a-unknown','developer-a','oss-20b','RESERVED',400,'2026-12-17')")
        self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id='a-unknown'")
        # Boundary equality is accepted per workspace even though the owner
        # has only 100 tokens of nominal grant space remaining.
        self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('a-boundary','developer-a','oss-20b','RESERVED',600,'2026-12-17')")
        self.db.execute("UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=600,http_status=200 WHERE id='a-boundary'")
        self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('b-success','developer-b','qwen','RESERVED',300,'2026-12-17')")
        self.db.execute("UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=210,http_status=200 WHERE id='b-success'")
        usage_sql = "SELECT COUNT(*) attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) accounted_tokens,COALESCE(SUM(CASE WHEN a.state='UNKNOWN' THEN a.reserved_tokens ELSE 0 END),0) unknown_holds FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?"
        self.assertEqual(self.db.execute(usage_sql, ('developer-a',)).fetchone(), (2, 1000, 400))
        self.assertEqual(self.db.execute(usage_sql, ('developer-b',)).fetchone(), (1, 210, 0))
        self.assertEqual(self.db.execute(usage_sql, ('owner',)).fetchone(), (7, 99000, 99000))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('a-over','developer-a','oss-20b','RESERVED',1,'2026-12-17')")
        self.db.execute("INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('b-boundary','developer-b','qwen','RESERVED',790,'2026-12-17')")
        self.db.execute("UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=790,http_status=200 WHERE id='b-boundary'")
        self.assertEqual(self.db.execute(usage_sql, ('developer-b',)).fetchone(), (2, 1000, 0))

    def test_workspace_credentials_only_store_authenticated_ciphertext_and_revoke_budget(self):
        self.db.execute("INSERT INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES('encrypted','Encrypted','p','OWNER_MANAGED','2026-12-17')")
        self.db.execute("INSERT INTO workspace_execution_budgets(workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by) VALUES('encrypted',2,1000,1,1,'2026-12-17','owner')")
        self.db.execute("INSERT INTO workspace_cortensor_credentials(workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,eligible_models_json,verified_at,enabled,created_at,updated_at) VALUES('encrypted','keyed-fingerprint-encrypted','ciphertext','nonce','salt','[\"oss-20b\"]','2026-12-17',1,'2026-12-17','2026-12-17')")
        columns = {row[1] for row in self.db.execute('PRAGMA table_info(workspace_cortensor_credentials)')}
        self.assertNotIn('api_key', columns)
        self.assertTrue({'credential_fingerprint', 'ciphertext_b64', 'nonce_b64', 'salt_b64', 'revoked_at'} <= columns)
        # Mirrors credential revocation: key material is erased and execution
        # budget is disabled atomically; historical attempts remain untouched.
        self.db.execute("UPDATE workspace_cortensor_credentials SET credential_fingerprint=NULL,ciphertext_b64=NULL,nonce_b64=NULL,salt_b64=NULL,enabled=0,revoked_at='2026-12-18' WHERE workspace_id='encrypted'")
        self.db.execute("UPDATE workspace_execution_budgets SET enabled=0 WHERE workspace_id='encrypted'")
        self.assertEqual(self.db.execute("SELECT credential_fingerprint,ciphertext_b64,enabled,revoked_at FROM workspace_cortensor_credentials WHERE workspace_id='encrypted'").fetchone(), (None, None, 0, '2026-12-18'))
        self.assertEqual(self.db.execute("SELECT enabled FROM workspace_execution_budgets WHERE workspace_id='encrypted'").fetchone(), (0,))

    def test_invite_revocation_and_role_updates_are_tenant_scoped(self):
        for workspace in ('invited-a', 'invited-b'):
            self.db.execute(
                "INSERT INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES(?,?,?,'OWNER_MANAGED','2026-12-17')",
                (workspace, workspace, f'principal-{workspace}'),
            )
        self.db.execute("INSERT INTO workspace_invitations(id,workspace_id,membership_id,principal_id,role,credential_sha256,idempotency_key,invited_by,created_at,expires_at) VALUES('invite-a','invited-a','member-a','principal-a','editor','digest-a','same-key','owner-a','2026-12-17','2099-01-01')")
        # Same idempotency key in another tenant cannot reveal or affect the invite.
        self.db.execute("INSERT INTO workspace_invitations(id,workspace_id,membership_id,principal_id,role,credential_sha256,idempotency_key,invited_by,created_at,expires_at) VALUES('invite-b','invited-b','member-b','principal-b','viewer','digest-b','same-key','owner-b','2026-12-17','2099-01-01')")
        self.assertEqual(self.db.execute("UPDATE workspace_invitations SET revoked_at='2026-12-18' WHERE workspace_id='invited-b' AND id='invite-a' AND accepted_at IS NULL AND revoked_at IS NULL").rowcount, 0)
        self.assertEqual(self.db.execute("UPDATE workspace_invitations SET revoked_at='2026-12-18' WHERE workspace_id='invited-a' AND id='invite-a' AND accepted_at IS NULL AND revoked_at IS NULL").rowcount, 1)
        self.assertIsNone(self.db.execute("SELECT id FROM workspace_invitations WHERE credential_sha256='digest-a' AND revoked_at IS NULL AND julianday(expires_at)>julianday('now')").fetchone())
        self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('member-a','invited-a','principal-a','editor','member-digest','2026-12-17')")
        self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('member-b','invited-b','principal-b','viewer','other-digest','2026-12-17')")
        role_change = "UPDATE workspace_memberships SET role='viewer' WHERE id=? AND workspace_id=? AND role<>'owner' AND revoked_at IS NULL"
        self.assertEqual(self.db.execute(role_change, ('member-a', 'invited-b')).rowcount, 0)
        self.assertEqual(self.db.execute(role_change, ('member-a', 'invited-a')).rowcount, 1)
        self.assertEqual(self.db.execute("SELECT role FROM workspace_memberships WHERE id='member-b'").fetchone(), ('viewer',))

    def test_workspace_routes_enforce_scope_owner_roles_and_fail_closed(self):
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        self.assertIn("WHERE a.workspace_id=? ORDER BY a.started_at DESC LIMIT 100", worker)
        self.assertIn("workspaceId==='owner'&&!actor.legacyOwner", worker)
        self.assertIn("env.RUNNER_CREDENTIAL_SCOPE!=='workspace-v1'", worker)
        self.assertIn("provider_free_plan_confirmed=1", worker)
        self.assertIn("provider_billing_acknowledged=1", worker)
        self.assertIn("provider_plan_attestation='FREE'", worker)
        self.assertIn("w.registration_mode<>'SELF_SERVICE'", worker)
        self.assertIn("UPDATE workspace_execution_budgets SET enabled=0", worker)
        self.assertIn("/api/v1/auth/invitations/accept", worker)
        self.assertIn("/api/v1/auth/switch-workspace", worker)
        self.assertIn("if(!actor.legacyOwner)return json({error:'account owner permission required'},403)", worker)
        self.assertIn("role<>'owner' AND revoked_at IS NULL", worker)
        self.assertIn("UPDATE workspace_memberships SET role=?", worker)
        self.assertIn("x-berth-cortensor-key", worker)
        self.assertIn("direct execution proxy is disabled", worker)
        self.assertIn("credential_sha256", worker)
        self.assertIn("reconciliationReadPath[1].toLowerCase(),workspace", worker)
        self.assertIn("FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?').bind(workspace)", worker)
        self.assertIn("capacity_scope:ownerScope?'BERTH_CUMULATIVE_VERIFICATION_GRANT_ONLY':'BERTH_WORKSPACE_BUDGET_ONLY'", worker)
        self.assertIn("const workspaceCanDispatch=workspaceId==='owner'||await executionReady(env,workspaceId)", worker)
        self.assertIn("AND ? >= (SELECT COUNT(*) FROM verification_attempts a WHERE a.workspace_id=workspace_execution_budgets.workspace_id)", worker)

    def test_self_service_registration_isolated_and_zero_budget(self):
        migration = (ROOT / "apps/control-plane/migrations/0021_self_service_onboarding.sql").read_text()
        self.assertIn("registration_mode TEXT NOT NULL DEFAULT 'OWNER_MANAGED'", migration)
        self.db.execute(
            "INSERT INTO workspaces(id,label,founder_principal_id,source,idempotency_key,created_at,registration_mode) VALUES('self-a','Self A','principal-a','OWNER_MANAGED','hash-a','2026-12-18','SELF_SERVICE')"
        )
        self.db.execute(
            "INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('owner-a','self-a','principal-a','owner','secret-hash-a','2026-12-18')"
        )
        self.db.execute("INSERT INTO workspace_execution_budgets(workspace_id,updated_at,updated_by) VALUES('self-a','2026-12-18','principal-a')")
        self.assertEqual(self.db.execute("SELECT registration_mode,owner_key_confirmed_at FROM workspaces WHERE id='self-a'").fetchone(), ('SELF_SERVICE', None))
        self.assertEqual(self.db.execute("SELECT request_cap,token_cap,enabled,provider_free_plan_confirmed,provider_billing_acknowledged,provider_entitlement_status FROM workspace_execution_budgets WHERE workspace_id='self-a'").fetchone(), (0, 0, 0, 0, 0, 'UNKNOWN'))
        self.assertEqual(self.db.execute("SELECT session_version FROM workspace_memberships WHERE id='owner-a'").fetchone(), (1,))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO workspaces(id,label,founder_principal_id,source,idempotency_key,created_at,registration_mode) VALUES('self-b','Self B','principal-b','OWNER_MANAGED','hash-a','2026-12-18','SELF_SERVICE')"
            )

    def test_consent_guard_requires_billing_ack_owner_key_confirmation_and_scoped_credential(self):
        self.db.execute("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'OWNER_AUTHORIZED')")
        self.db.execute("INSERT INTO workspaces(id,label,founder_principal_id,source,created_at,registration_mode) VALUES('self-consent','Self','principal','OWNER_MANAGED','2026-12-18','SELF_SERVICE')")
        self.db.execute("INSERT INTO workspace_execution_budgets(workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by) VALUES('self-consent',2,1000,1,1,'2026-12-18','principal')")
        self.db.execute("INSERT INTO workspace_provider_consents(id,workspace_id,principal_id,request_cap,token_cap,provider_plan_attestation,accepts_provider_billing_risk,consent_execution,consent_version,created_at) VALUES('c-self','self-consent','principal',2,1000,'FREE',1,1,'test-v1','2026-12-18')")
        self.db.execute("UPDATE workspace_execution_budgets SET provider_billing_acknowledged=1,execution_consent_at='2026-12-18',execution_consent_id='c-self',provider_plan_attestation='FREE',provider_entitlement_status='USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED' WHERE workspace_id='self-consent'")
        self.db.execute("INSERT INTO workspace_cortensor_credentials(workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,eligible_models_json,verified_at,enabled,created_at,updated_at) VALUES('self-consent','tenant-key-fingerprint','cipher','nonce','salt','[\"oss-20b\"]','2026-12-18',1,'2026-12-18','2026-12-18')")
        insert_attempt = "INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,started_at) VALUES('consent-attempt','self-consent','oss-20b','RESERVED',100,'2026-12-18')"
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(insert_attempt)
        self.db.execute("UPDATE workspaces SET owner_key_confirmed_at='2026-12-18' WHERE id='self-consent'")
        self.db.execute(insert_attempt)
        self.assertEqual(self.db.execute("SELECT workspace_id,reserved_tokens FROM verification_attempts WHERE id='consent-attempt'").fetchone(), ('self-consent', 100))

    def test_registration_trigger_limits_concurrent_and_repeated_source_attempts(self):
        for number in range(10):
            self.db.execute("INSERT INTO workspace_registration_rate_events(id,ip_hash,created_at) VALUES(?,?,datetime('now'))", (f'rate-{number}', 'same-source-hash'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_registration_rate_events(id,ip_hash,created_at) VALUES('rate-over','same-source-hash',datetime('now'))")

    def test_registration_trigger_has_atomic_global_hourly_limit(self):
        for number in range(100):
            self.db.execute("INSERT INTO workspace_registration_rate_events(id,ip_hash,created_at) VALUES(?,?,datetime('now'))", (f'global-rate-{number}', f'source-{number}'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_registration_rate_events(id,ip_hash,created_at) VALUES('global-rate-over','new-source',datetime('now'))")

    def test_registration_route_uses_origin_idempotency_and_one_time_key(self):
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        registration = worker[worker.index("if(path==='/api/v1/auth/register'"):worker.index("if(path==='/api/v1/auth/login'")]
        self.assertIn("originAllowed(req,env)", registration)
        self.assertIn("idempotency-key", registration)
        self.assertIn("access_key_disclosure:'ONCE'", registration)
        self.assertIn("recovery_code:recoveryCode", registration)
        self.assertIn("execution_enabled:false", registration)
        self.assertIn("registration-idempotency:v1", registration)
        self.assertIn("encryptOneTimeResponse", registration)
        self.assertIn("workspace_registration_rate_events", registration)
        self.assertIn("/api/v1/auth/credential/confirm", worker)
        self.assertIn("/api/v1/auth/credential/rotate", worker)
        self.assertIn("/api/v1/auth/recover", worker)
        self.assertIn("provider_quota_status:'UNKNOWN'", worker)
        self.assertIn("accept_provider_billing_risk", worker)

    def test_recovery_code_is_workspace_scoped_single_use_and_replay_cache_is_encrypted(self):
        self.db.execute("INSERT INTO workspaces(id,label,founder_principal_id,source,created_at,registration_mode) VALUES('recovery-a','Recovery','principal-a','OWNER_MANAGED','2026-12-18','SELF_SERVICE')")
        self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('recovery-owner','recovery-a','principal-a','owner','access-hash','2026-12-18')")
        self.db.execute("INSERT INTO workspace_execution_budgets(workspace_id,request_cap,token_cap,enabled,updated_at,updated_by) VALUES('recovery-a',3,5000,0,'2026-12-18','principal-a')")
        self.db.execute("INSERT INTO workspace_membership_recovery_codes(id,workspace_id,membership_id,code_hmac,created_at) VALUES('code-a','recovery-a','recovery-owner','hmac-a','2026-12-18')")
        self.db.execute("INSERT INTO workspace_registration_attempts(id,ip_hash,idempotency_hash,workspace_id,membership_id,session_version,response_ciphertext_b64,response_nonce_b64,response_salt_b64,response_expires_at,outcome,created_at) VALUES('reg-a','ip-hash','idem-hash','recovery-a','recovery-owner',1,'cipher','nonce','salt','2099-01-01','CREATED','2026-12-18')")
        # Raw access and recovery secrets have no columns in either table.
        registration_columns = {row[1] for row in self.db.execute('PRAGMA table_info(workspace_registration_attempts)')}
        recovery_columns = {row[1] for row in self.db.execute('PRAGMA table_info(workspace_membership_recovery_codes)')}
        self.assertNotIn('access_key', registration_columns)
        self.assertNotIn('recovery_code', registration_columns | recovery_columns)
        self.assertIn('response_ciphertext_b64', registration_columns)
        self.assertEqual(self.db.execute("SELECT code_hmac FROM workspace_membership_recovery_codes WHERE id='code-a'").fetchone(), ('hmac-a',))
        self.db.commit()

        # First recovery claimant atomically consumes the code and rotates the
        # membership/session version; a concurrent stale claimant cannot mutate
        # the budget or install a second key.
        self.db.execute('BEGIN')
        consumed = self.db.execute("UPDATE workspace_membership_recovery_codes SET used_at='2026-12-18T00:00:00Z',consumed_by='claim-1' WHERE id='code-a' AND used_at IS NULL").rowcount
        changed = self.db.execute("UPDATE workspace_memberships SET credential_sha256='new-hash',session_version=session_version+1 WHERE id='recovery-owner' AND session_version=1 AND EXISTS(SELECT 1 FROM workspace_membership_recovery_codes WHERE id='code-a' AND consumed_by='claim-1')").rowcount
        self.db.commit()
        self.assertEqual((consumed, changed), (1, 1))
        self.db.execute('BEGIN')
        stale_consumed = self.db.execute("UPDATE workspace_membership_recovery_codes SET used_at='2026-12-18T00:00:01Z',consumed_by='claim-2' WHERE id='code-a' AND used_at IS NULL").rowcount
        stale_member = self.db.execute("UPDATE workspace_memberships SET credential_sha256='other-hash',session_version=session_version+1 WHERE id='recovery-owner' AND session_version=1 AND EXISTS(SELECT 1 FROM workspace_membership_recovery_codes WHERE id='code-a' AND consumed_by='claim-2')").rowcount
        self.db.commit()
        self.assertEqual((stale_consumed, stale_member), (0, 0))
        self.assertEqual(self.db.execute("SELECT credential_sha256,session_version FROM workspace_memberships WHERE id='recovery-owner'").fetchone(), ('new-hash', 2))
        self.assertEqual(self.db.execute("SELECT request_cap,token_cap,enabled FROM workspace_execution_budgets WHERE workspace_id='recovery-a'").fetchone(), (3, 5000, 0))

    def test_workspace_provider_credential_discovery_rejects_redirects(self):
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        self.assertIn("https://api.cortensor.app/v1/models", worker)
        self.assertIn("redirect:'error'", worker)
        self.assertIn("AbortSignal.timeout(10000)", worker)

    def test_isolated_provisioning_never_prints_or_embeds_credential_in_sql(self):
        with tempfile.TemporaryDirectory(prefix="berth-identity-test-") as directory:
            result = subprocess.run(
                [sys.executable, str(ROOT / "scripts/provision_isolated_workspace.py"), "--out-dir", directory],
                capture_output=True, text=True, check=True,
            )
            path = pathlib.Path(directory)
            access_key = (path / "access-key.txt").read_text().strip()
            sql = (path / "d1-insert.sql").read_text()
            self.assertRegex(access_key, r"^berth_mem_[A-Za-z0-9_-]{43}$")
            self.assertNotIn(access_key, sql + result.stdout + result.stderr)
            self.assertEqual((path / "access-key.txt").stat().st_mode & 0o777, 0o600)
            self.assertEqual(path.stat().st_mode & 0o777, 0o700)


if __name__ == "__main__":
    unittest.main()
