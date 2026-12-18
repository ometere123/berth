import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from berth.receipts import create_envelope, validate_run_receipt_body, verify_envelope, verify_receipt_document

class ReceiptTests(unittest.TestCase):
    def test_signature_and_tampering(self):
        key=Ed25519PrivateKey.generate()
        envelope=create_envelope({'mode':'FIXTURE','n':5},'issuer','key-1',key)
        trust={('issuer','key-1'):key.public_key()}
        self.assertTrue(verify_envelope(envelope,trust,lambda body: None)['authenticity'])
        changed=copy.deepcopy(envelope); changed['body']['n']=6
        with self.assertRaises(ValueError): verify_envelope(changed,trust,lambda body: None)
        with self.assertRaises(ValueError): verify_envelope(envelope,{},lambda body: None)
    def test_unsigned_is_not_authentic(self):
        envelope=create_envelope({'mode':'FIXTURE'},'issuer')
        self.assertFalse(verify_envelope(envelope,{},lambda body: None)['authenticity'])
        envelope['key_id']='bad'
        with self.assertRaises(ValueError): verify_envelope(envelope,{},lambda body: None)
    def test_schema_validator_runs(self):
        envelope=create_envelope({'mode':'FIXTURE'},'issuer')
        def reject(_): raise ValueError('invalid schema')
        with self.assertRaises(ValueError): verify_envelope(envelope,{},reject)

    def test_typescript_receipt_matches_shared_schema_and_python_verifier(self):
        root=Path(__file__).resolve().parents[1]
        script=root/'apps/control-plane/tests/receipt_fixture.mjs'
        result=subprocess.run(['node','--experimental-strip-types',str(script)],check=True,capture_output=True,text=True)
        document=json.loads(result.stdout)
        envelope=document['envelope']
        failed_envelope=document['failed_envelope']
        self.assertEqual(document['derived_envelope'],envelope)
        self.assertEqual(set(envelope),{'schema_version','body','canonicalization','content_sha256','issuer_id','key_id','signature_algorithm','signature_base64'})
        validate_run_receipt_body(envelope['body'])
        validate_run_receipt_body(failed_envelope['body'])
        diagnostics=failed_envelope['body']['execution_diagnostics']
        self.assertEqual(diagnostics['code'],'SDK_RESPONSE_NORMALIZATION_FAILED')
        self.assertEqual(diagnostics['exception_type'],'ValueError')
        self.assertEqual(diagnostics['token_usage']['total_tokens'],55)
        self.assertTrue(diagnostics['response_shape']['raw_final_content_present'])
        self.assertNotIn('output_sha256',json.dumps(failed_envelope['body']))
        self.assertNotIn('PRIVATE_EXCEPTION_MESSAGE',json.dumps(failed_envelope['body']))
        self.assertNotIn('PRIVATE_MODEL_RESPONSE',json.dumps(failed_envelope['body']))
        self.assertTrue(verify_receipt_document(failed_envelope,document['trust_store'])['authenticity'])
        attempt=envelope['body']['attempts'][0]
        self.assertEqual(attempt['safe_request_id'],'gw-fixture-123')
        self.assertEqual(attempt['actual_model'],'oss-20b')
        self.assertEqual(attempt['elapsed_ms'],2821)
        self.assertIn('openminion-tool:lookup_berth_reference:berth:planning:v1',envelope['body']['artifact_refs'])
        self.assertIn('openminion_registered_tool_invocation', {item['check_id'] for item in envelope['body']['quality_checks']})
        self.assertNotIn('output',envelope['body'])
        self.assertNotIn('private output',json.dumps(envelope['body']).lower())
        checked=verify_receipt_document(envelope,document['trust_store'])
        self.assertTrue(checked['integrity'])
        self.assertTrue(checked['authenticity'])
        with tempfile.TemporaryDirectory() as directory:
            receipt_path=Path(directory)/'receipt.json'
            trust_path=Path(directory)/'trust.json'
            receipt_path.write_text(json.dumps(envelope))
            trust_path.write_text(json.dumps(document['trust_store']))
            cli=subprocess.run([sys.executable,'-m','berth','verify-receipt',str(receipt_path),'--trust-store',str(trust_path)],cwd=root,capture_output=True,text=True)
            self.assertEqual(cli.returncode,0,cli.stderr+cli.stdout)
            self.assertTrue(json.loads(cli.stdout)['authenticity'])
        changed=copy.deepcopy(envelope)
        changed['body']['run_id']='tampered'
        with self.assertRaisesRegex(ValueError,'content hash mismatch'):
            verify_receipt_document(changed,document['trust_store'])
        invalid=copy.deepcopy(envelope)
        invalid['body']['output']={'secret':'must be rejected by the shared schema'}
        with self.assertRaisesRegex(ValueError,'run_receipt_body.schema.json validation failed'):
            verify_receipt_document(invalid,document['trust_store'])

    def test_successful_live_receipt_requires_agent_checks(self):
        body={
            'schema_version':'1.0','mode':'LIVE','run_id':'r','workload_id':'w','workload_revision':1,
            'sdk_version':'0.1.27','provider_adapter_version':'openminion@0.1.27:cortensor-openai-compat',
            'input_fingerprint':'a'*64,'started_at':'2026-12-16T00:00:00Z','ended_at':'2026-12-16T00:00:01Z',
            'outcome':'SUCCEEDED','attempts':[],'quality_checks':[],'accounting_coverage':'UNKNOWN',
            'diagnostic_notes':[],'artifact_refs':[]}
        with self.assertRaisesRegex(ValueError,'acceptance checks'):
            validate_run_receipt_body(body)
