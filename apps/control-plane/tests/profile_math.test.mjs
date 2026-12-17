import assert from 'node:assert/strict';
import test from 'node:test';
import {summarizeProfile} from '../src/profile_math.ts';

test('no attempts is incomplete, never a measured zero',()=>{
 const x=summarizeProfile([{id:'run',state:'SUCCEEDED'}],[]);
 assert.deepEqual(x.completeTotals,[]);
 assert.equal(x.missingRuns,1);
 assert.equal(x.uninstrumentedRuns,1);
});

test('actual zero is distinct from missing and null usage',()=>{
 const jobs=[{id:'zero',state:'SUCCEEDED'},{id:'null',state:'FAILED'}];
 const x=summarizeProfile(jobs,[{job_id:'zero',actual_tokens:0,reserved_tokens:20},{job_id:'null',actual_tokens:null,reserved_tokens:30}]);
 assert.deepEqual(x.completeTotals,[0]);
 assert.equal(x.reservedTokens,30);
 assert.equal(x.failureCount,1);
 assert.equal(x.missingRuns,1);
});

test('partial attempts make the whole run incomplete',()=>{
 const x=summarizeProfile([{id:'run',state:'UNKNOWN_OUTCOME'}],
  [{job_id:'run',actual_tokens:20,reserved_tokens:40},{job_id:'run',actual_tokens:null,reserved_tokens:50}]);
 assert.deepEqual(x.completeTotals,[]);
 assert.equal(x.unknownAttempts,1);
 assert.equal(x.reservedTokens,50);
 assert.equal(x.failureCount,1);
});
