import assert from "node:assert/strict";
import test from "node:test";
import { evaluateDiscoveredLodash } from "../src/discovery-evaluation.js";

const unrelated = { functionName: "hashDelete", file: "lodash.js", line: 1980 };
const supported = { functionName: "baseUnset", file: "lodash.js", line: 4374 };

test("does not run the detector without a supported CodeQL candidate", () => {
  let calls = 0;
  const result = evaluateDiscoveredLodash(
    { packageVersion: "4.17.21", candidates: [unrelated] },
    () => {
      calls += 1;
    },
  );
  assert.equal(result.status, "no-supported-candidate");
  assert.equal(result.detectorExecuted, false);
  assert.equal(calls, 0);
});

test("feeds a CodeQL baseUnset candidate to the real Lodash adapter", () => {
  const result = evaluateDiscoveredLodash({
    packageVersion: "4.17.21",
    candidates: [unrelated, supported],
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(result.selectedCandidate, supported);
  assert.deepEqual(result.detector.removedProperties, ["canApprove"]);
  assert.equal(result.detector.observedBaselineDecision, "allow");
  assert.equal(result.detector.observedDecision, "deny");
  assert.equal(result.detector.securityEffect, true);
  assert.equal(result.unsupportedCandidates.length, 1);
});
