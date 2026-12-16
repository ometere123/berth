"""Portable RFC 8785 and Ed25519 envelope primitives.

Integrity and issuer authentication do not establish that an observation is true.
"""
import base64
import json
import hashlib
import hmac
from datetime import datetime, timezone
from pathlib import Path
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from jsonschema import Draft202012Validator, FormatChecker
import rfc8785


def _contract_root():
    return Path(__file__).resolve().parents[1] / "BERTH_Builder_Package" / "contracts"


def _validate_schema(value, schema_name):
    schema = json.loads((_contract_root() / schema_name).read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    errors = sorted(Draft202012Validator(schema, format_checker=FormatChecker()).iter_errors(value), key=lambda item: tuple(str(part) for part in item.absolute_path))
    if errors:
        issue = errors[0]
        location = ".".join(str(part) for part in issue.absolute_path) or "$"
        raise ValueError(f"{schema_name} validation failed at {location}: {issue.message}")


def validate_run_receipt_body(body):
    """Validate the shared receipt schema and safety-critical cross-field rules."""
    _validate_schema(body, "run_receipt_body.schema.json")
    if not isinstance(body["input_fingerprint"], str) or len(body["input_fingerprint"]) != 64 or any(c not in "0123456789abcdef" for c in body["input_fingerprint"]):
        raise ValueError("input_fingerprint must be a lowercase HMAC-SHA256 hex digest")

    def timestamp(value, label):
        if value is None:
            return None
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.utcoffset() != timezone.utc.utcoffset(parsed):
            raise ValueError(f"{label} must be UTC normalized")
        return parsed

    started = timestamp(body["started_at"], "started_at")
    ended = timestamp(body["ended_at"], "ended_at")
    if started and ended and ended < started:
        raise ValueError("ended_at must not precede started_at")
    for attempt in body["attempts"]:
        attempt_start = timestamp(attempt["start_at"], "attempt.start_at")
        attempt_end = timestamp(attempt["finished_at"], "attempt.finished_at")
        if attempt_start and attempt_end and attempt_end < attempt_start:
            raise ValueError("attempt.finished_at must not precede attempt.start_at")
        for metric in attempt["metrics"]:
            value, source, reason = metric["value"], metric["source"], metric["missing_reason"]
            if source == "UNKNOWN" and (value is not None or not reason):
                raise ValueError("UNKNOWN metrics require a null value and missing_reason")
            if value is None and not reason:
                raise ValueError("null metrics require missing_reason")
            if source == "OBSERVED" and value is not None and not metric["evidence_refs"]:
                raise ValueError("observed metrics require evidence_refs")
            if body["mode"] != "LIVE" and source == "OBSERVED":
                raise ValueError("non-LIVE receipt cannot claim observed metrics")

    if body["mode"] == "LIVE" and body["outcome"] == "SUCCEEDED":
        checks = {item["check_id"]: item["outcome"] for item in body["quality_checks"]}
        required = {"typed_output", "bundled_source_citation", "citation_is_in_reviewed_corpus"}
        if not required.issubset(checks) or any(checks[name] != "PASS" for name in required):
            raise ValueError("successful LIVE receipt lacks verified agent acceptance checks")
        if not body["attempts"]:
            raise ValueError("successful LIVE receipt must include provider attempts")


def verify_receipt_document(envelope, trust_store=None):
    """Verify receipt schemas/hash/signature; omitted trust proves no authenticity."""
    _validate_schema(envelope, "signed_envelope.schema.json")
    validate_run_receipt_body(envelope["body"])
    canonical = rfc8785.dumps(envelope["body"])
    expected = hashlib.sha256(canonical).hexdigest()
    if not hmac.compare_digest(expected, envelope["content_sha256"]):
        raise ValueError("content hash mismatch")
    if envelope["signature_algorithm"] == "NONE":
        if envelope["key_id"] is not None or envelope["signature_base64"] is not None:
            raise ValueError("invalid unsigned envelope")
        return {"integrity": True, "authenticity": False, "reason": "receipt is unsigned"}

    keys = {}
    if trust_store:
        if isinstance(trust_store.get("trust"), dict):
            trust_store = {"keys": [trust_store["trust"]]}
        elif isinstance(trust_store, dict) and "public_key_base64" in trust_store:
            trust_store = {"keys": [trust_store]}
        for item in trust_store.get("keys", []):
            if item.get("algorithm") != "Ed25519":
                continue
            der = base64.b64decode(item["public_key_base64"], validate=True)
            public = serialization.load_der_public_key(der)
            if isinstance(public, Ed25519PublicKey):
                keys[(item["issuer_id"], item["key_id"])] = public
    key = keys.get((envelope["issuer_id"], envelope["key_id"]))
    if key is None:
        return {"integrity": True, "authenticity": False, "reason": "no trusted public key for issuer and key id"}
    return verify_envelope(envelope, keys, validate_run_receipt_body) | {"reason": None}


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
