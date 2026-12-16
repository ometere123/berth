import json
import pathlib
import sqlite3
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
        self.assertTrue({'workloads', 'workload_revisions', 'workload_profiles', 'schedules', 'demand_contracts', 'demand_contract_revisions', 'run_receipts', 'verification_attempts'} <= tables)
        columns = {row[1] for row in self.db.execute('PRAGMA table_info(workloads)')}
        self.assertTrue({'revision', 'manifest_json', 'intent', 'acceptance_criteria_json'} <= columns)
        indexes = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='index'")}
        self.assertIn('workload_revisions_workspace_idempotency', indexes)
        self.assertIn('schedules_workspace_idempotency', indexes)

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
