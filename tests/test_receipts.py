import copy
import unittest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from berth.receipts import create_envelope, verify_envelope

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
