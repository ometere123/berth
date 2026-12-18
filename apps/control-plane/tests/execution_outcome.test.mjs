import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyRunnerOutcome} from '../src/execution_outcome.ts';

test('settled provider response with typed-output rejection is a failed application run',()=>{
 const result=classifyRunnerOutcome(422,false,'MODEL_OUTPUT_SCHEMA_INVALID');
 assert.deepEqual(result,{state:'FAILED',errorCode:'MODEL_OUTPUT_SCHEMA_INVALID'});
});

test('an unresolved runner 5xx preserves unknown outcome semantics',()=>{
 const result=classifyRunnerOutcome(502,false,'PROVIDER_OUTCOME_UNKNOWN');
 assert.deepEqual(result,{state:'UNKNOWN_OUTCOME',errorCode:'PROVIDER_OUTCOME_UNKNOWN'});
});

test('success requires a separately verified output',()=>{
 assert.deepEqual(classifyRunnerOutcome(200,true),{state:'SUCCEEDED',errorCode:null});
 assert.deepEqual(classifyRunnerOutcome(200,false),{state:'FAILED',errorCode:'ACCEPTANCE_CRITERIA_FAILED'});
});

test('untrusted diagnostic codes are not copied into durable job state',()=>{
 assert.deepEqual(classifyRunnerOutcome(422,false,'raw error text'),{state:'FAILED',errorCode:'HTTP_422'});
});
