"""Portable RFC 8785 and Ed25519 envelope primitives.

Integrity and issuer authentication do not establish that an observation is true.
"""
import base64
import hashlib
import hmac
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
import rfc8785


def create_envelope(body, issuer, key_id=None, private_key=None):
    canonical = rfc8785.dumps(body)
    if not isinstance(body, dict) or not issuer:
        raise ValueError('body object and issuer required')
    if (key_id is None) != (private_key is None):
        raise ValueError('key id and private key must be supplied together')
    signature = private_key.sign(canonical) if private_key is not None else None
    return {'schema_version':'1.0','body':body,'canonicalization':'RFC8785',
            'content_sha256':hashlib.sha256(canonical).hexdigest(),'issuer_id':issuer,
            'key_id':key_id,'signature_algorithm':'Ed25519' if signature else 'NONE',
            'signature_base64':base64.b64encode(signature).decode() if signature else None}


def verify_envelope(envelope, trusted_keys, body_validator):
    """Require trusted (issuer, key id), strict shape and a caller-supplied schema validator."""
    fields={'schema_version','body','canonicalization','content_sha256','issuer_id','key_id','signature_algorithm','signature_base64'}
    if not isinstance(envelope,dict) or set(envelope)!=fields or envelope['schema_version']!='1.0' or envelope['canonicalization']!='RFC8785' or not isinstance(envelope['body'],dict):
        raise ValueError('invalid envelope shape')
    body_validator(envelope['body'])
    canonical=rfc8785.dumps(envelope['body'])
    if not isinstance(envelope['content_sha256'],str) or not hmac.compare_digest(hashlib.sha256(canonical).hexdigest(),envelope['content_sha256']):
        raise ValueError('content hash mismatch')
    if envelope['signature_algorithm']=='NONE':
        if envelope['key_id'] is not None or envelope['signature_base64'] is not None: raise ValueError('invalid unsigned envelope')
        return {'integrity':True,'authenticity':False}
    if envelope['signature_algorithm']!='Ed25519': raise ValueError('unsupported signature algorithm')
    key=trusted_keys.get((envelope['issuer_id'],envelope['key_id']))
    if not isinstance(key,Ed25519PublicKey): raise ValueError('untrusted issuer or key')
    try:
        signature=base64.b64decode(envelope['signature_base64'],validate=True)
        key.verify(signature,canonical)
    except (ValueError,TypeError,InvalidSignature) as exc:
        raise ValueError('invalid signature') from exc
    return {'integrity':True,'authenticity':True}
