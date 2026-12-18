import json
import sys
import unittest
from pathlib import Path

from openminion.modules.llm.schemas import LLMResponse, Message, UsageInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from berth_runner import agent


VALID = {
    "answer": "BERTH admits only work that fits the stated rolling limits and records the assumptions.",
    "citations": ["berth:planning:v1"],
    "caveats": [],
    "unknowns": ["Physical provider capacity is not reserved by this plan."],
}


def response(text="", *, ok=True, finish="stop", thinking=None, raw_message=None, usage=None):
    raw_message = raw_message if raw_message is not None else {"role": "assistant", "content": text}
    return LLMResponse(
        ok=ok,
        provider="openai",
        model="oss-20b",
        output_text=text,
        assistant_messages=[Message(role="assistant", content=text)] if text else [],
        thinking=thinking or [],
        usage=usage or UsageInfo(input_tokens=32, output_tokens=24, total_tokens=56, total_source="provider"),
        latency_ms=2345,
        finish_reason=finish,
        provider_raw={"id": "gw-fixture-1", "choices": [{"message": raw_message, "finish_reason": finish}]},
    )


class CompletionContractTests(unittest.TestCase):
    def test_valid_structured_response(self):
        output, diagnostics = agent._parse_typed_completion(response(json.dumps(VALID)), agent.DocsAnswer)
        self.assertEqual(output.answer, VALID["answer"])
        self.assertEqual(diagnostics["validation_stage"], "typed_json")
        self.assertEqual(diagnostics["token_usage"]["total_tokens"], 56)
        self.assertTrue(diagnostics["content_present"])

    def test_http_success_with_empty_final_content_is_not_success(self):
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(response(""), agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "MODEL_RESPONSE_EMPTY_FINAL_CONTENT")
        self.assertFalse(raised.exception.diagnostics["content_present"])

    def test_reasoning_only_response_is_distinguished_without_logging_reasoning(self):
        secret_reasoning = "PRIVATE_REASONING_SENTINEL"
        result = response("", thinking=[{"text": secret_reasoning}], raw_message={
            "role": "assistant", "content": "", "reasoning_content": secret_reasoning,
        })
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(result, agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "MODEL_RESPONSE_REASONING_ONLY")
        self.assertTrue(raised.exception.diagnostics["reasoning_present"])
        self.assertNotIn(secret_reasoning, json.dumps(raised.exception.diagnostics))

    def test_length_finish_reason_classifies_truncated_json(self):
        result = response('{"answer":"partial', finish="length")
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(result, agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "MODEL_OUTPUT_TRUNCATED")
        self.assertEqual(raised.exception.diagnostics["finish_reason"], "length")

    def test_production_truncation_shape_keeps_usage_without_retaining_response(self):
        private_partial = "x" * 922
        result = response(
            private_partial,
            finish="length",
            thinking=[{"text": "PRIVATE_REASONING_SENTINEL"}],
            raw_message={"role": "assistant", "content": private_partial, "reasoning": "PRIVATE_REASONING_SENTINEL"},
            usage=UsageInfo(input_tokens=540, output_tokens=512, total_tokens=1052, total_source="provider"),
        )
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(result, agent.DocsAnswer)
        diagnostics = raised.exception.diagnostics
        self.assertEqual(raised.exception.code, "MODEL_OUTPUT_TRUNCATED")
        self.assertEqual(diagnostics["validation_stage"], "sdk_completion_response")
        self.assertEqual(diagnostics["finish_reason"], "length")
        self.assertTrue(diagnostics["content_present"])
        self.assertTrue(diagnostics["reasoning_present"])
        self.assertEqual(diagnostics["output_bytes"], 922)
        self.assertEqual(diagnostics["token_usage"]["input_tokens"], 540)
        self.assertEqual(diagnostics["token_usage"]["output_tokens"], 512)
        self.assertEqual(diagnostics["token_usage"]["total_tokens"], 1052)
        serialized = json.dumps(diagnostics)
        self.assertNotIn(private_partial, serialized)
        self.assertNotIn("PRIVATE_REASONING_SENTINEL", serialized)

    def test_complete_markdown_json_fence_is_normalized_then_validated(self):
        fence = chr(96) * 3
        result = response(fence + "json\n" + json.dumps(VALID) + "\n" + fence)
        output, diagnostics = agent._parse_typed_completion(result, agent.DocsAnswer)
        self.assertEqual(output.citations, VALID["citations"])
        self.assertEqual(diagnostics["format_normalization"], "complete_markdown_json_fence_removed")

    def test_malformed_json_is_rejected_without_preserving_text(self):
        secret_output = "PRIVATE_OUTPUT_SENTINEL"
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(response(secret_output), agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "MODEL_OUTPUT_JSON_INVALID")
        self.assertNotIn(secret_output, json.dumps(raised.exception.diagnostics))

    def test_missing_required_fields_have_distinct_classification(self):
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(response("{}"), agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "MODEL_OUTPUT_REQUIRED_FIELDS_MISSING")
        self.assertTrue(any(e["type"] == "missing" for e in raised.exception.diagnostics["schema_errors"]))

    def test_invalid_source_citations_are_rejected(self):
        self.assertEqual(
            agent._citation_failure_code(["external:unreviewed"], expected_source="berth:planning:v1", require_expected=False),
            "CITATION_NOT_IN_REVIEWED_CORPUS",
        )
        self.assertEqual(
            agent._citation_failure_code(["berth:planning:v1"], expected_source="berth:release:v1", require_expected=True),
            "REQUIRED_PACK_CITATION_MISSING",
        )

    def test_sdk_rejection_after_http_200_is_not_accepted_and_keeps_usage(self):
        secret_output = "PRIVATE_HTTP_200_RESPONSE"
        result = response(secret_output, ok=False, raw_message={"role": "assistant", "content": secret_output})
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(result, agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "OPENMINION_SDK_COMPLETION_REJECTED")
        self.assertEqual(raised.exception.diagnostics["token_usage"]["total_tokens"], 56)
        self.assertTrue(raised.exception.diagnostics["content_present"])
        self.assertNotIn(secret_output, json.dumps(raised.exception.diagnostics))

    def test_unexpected_internal_exception_from_sdk_is_distinct_and_redacted(self):
        secret_detail = "PRIVATE_INTERNAL_DETAIL"
        rejected = response("", ok=False)
        rejected.error = type("Error", (), {
            "code": "PROVIDER_ERROR",
            "message": "RuntimeError: " + secret_detail,
            "details": {},
        })()
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(rejected, agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "UNEXPECTED_INTERNAL_EXCEPTION")
        self.assertEqual(raised.exception.diagnostics["sdk_exception_type"], "RuntimeError")
        self.assertNotIn(secret_detail, json.dumps(raised.exception.diagnostics))

    def test_sdk_raw_content_missing_from_normalized_text_is_normalization_failure(self):
        secret_output = "PRIVATE_UNNORMALIZED_RESPONSE"
        result = response("", raw_message={"role": "assistant", "content": secret_output})
        with self.assertRaises(agent._CompletionOutputError) as raised:
            agent._parse_typed_completion(result, agent.DocsAnswer)
        self.assertEqual(raised.exception.code, "SDK_RESPONSE_NORMALIZATION_FAILED")
        self.assertTrue(raised.exception.diagnostics["response_shape"]["raw_final_content_present"])
        self.assertNotIn(secret_output, json.dumps(raised.exception.diagnostics))

    def test_registered_tool_evidence_is_required(self):
        with self.assertRaisesRegex(ValueError, "registered-tool evidence"):
            agent._require_registered_tool_evidence([])

    def test_sdk_cortensor_compatibility_profile_disables_adapter_retries(self):
        from openminion.modules.llm.providers.openai.request_compatibility import resolve_openai_request_compat

        profile = resolve_openai_request_compat(provider_identity={
            "transport_adapter": "openai_chat",
            "wire_protocol_family": "openai_chat_completions",
            "service_vendor": "cortensor",
            "model_family": "oss",
        })
        self.assertTrue(profile.disable_adapter_retries)
        self.assertFalse(profile.retry_empty_payload_once)
        self.assertFalse(profile.retry_tool_transcript_error_once)
        self.assertEqual(agent._MAX_KNOWN_RETRIES_PER_COMPLETION, 0)
        self.assertEqual(agent._MAX_PROVIDER_REQUESTS_PER_RUN, 1)
        self.assertEqual(agent._MAX_OUTPUT_TOKENS, 768)


if __name__ == "__main__":
    unittest.main()
