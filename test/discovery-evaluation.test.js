import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateDiscoveredControlled,
  evaluateDiscoveredLodash,
  GUIDED_FIXTURE_IDS,
} from "../src/discovery-evaluation.js";

const unrelated = { functionName: "hashDelete", file: "lodash.js", line: 1980 };
const supported = { functionName: "baseUnset", file: "lodash.js", line: 4374 };

test("five guided cases cover vulnerable, bypass, and patched paths", () => {
  assert.equal(GUIDED_FIXTURE_IDS.length, 5);
  assert.equal(new Set(GUIDED_FIXTURE_IDS).size, 5);
  assert.ok(GUIDED_FIXTURE_IDS.includes("lodash-41723-wrapped-array"));
  assert.ok(GUIDED_FIXTURE_IDS.includes("lodash-4181-wrapped-array"));
});

test("controlled discovery does not run without an operation candidate", () => {
  let calls = 0;
  const runner = () => {
    calls += 1;
  };
  const missing = evaluateDiscoveredControlled(
    { candidates: [] },
    "reflect-delete",
    runner,
  );
  const assignment = evaluateDiscoveredControlled(
    { candidates: [] },
    "assignment-positive",
    runner,
  );
  assert.equal(missing.status, "no-operation-candidate");
  assert.equal(missing.expectedDeletion, true);
  assert.equal(missing.detectorExecuted, false);
  assert.equal(assignment.status, "assignment-positive-control");
  assert.equal(assignment.detectorExecuted, false);
  assert.equal(calls, 0);
});

test("controlled CodeQL candidate reaches runtime deletion and impact checks", () => {
  const analysis = {
    candidates: [
      { functionName: "removePath", file: "security-delete.js", line: 5 },
      { functionName: "removeOwnPath", file: "safe-delete.js", line: 9 },
    ],
  };
  const positive = evaluateDiscoveredControlled(analysis, "security-delete");
  const negative = evaluateDiscoveredControlled(analysis, "safe-delete");
  assert.equal(positive.status, "completed");
  assert.equal(positive.detector.observedDeletion, true);
  assert.equal(positive.detector.securityEffect, true);
  assert.deepEqual(positive.detector.removedProperties, ["canApprove"]);
  assert.equal(negative.status, "completed");
  assert.equal(negative.detector.observedDeletion, false);
  assert.equal(negative.detector.securityEffect, false);
});

test("does not run the detector without a supported CodeQL candidate", () => {
  let calls = 0;
  const result = evaluateDiscoveredLodash(
    { packageVersion: "4.17.21", candidates: [unrelated] },
    "lodash-41721-string",
    () => {
      calls += 1;
    },
  );
  assert.equal(result.status, "no-supported-candidate");
  assert.equal(result.detectorExecuted, false);
  assert.equal(calls, 0);
});

test("feeds a CodeQL baseUnset candidate to the real Lodash adapter", () => {
  const result = evaluateDiscoveredLodash(
    {
      packageVersion: "4.17.21",
      candidates: [unrelated, supported],
    },
    "lodash-41721-string",
  );
  assert.equal(result.status, "completed");
  assert.deepEqual(result.selectedCandidate, supported);
  assert.deepEqual(result.detector.removedProperties, ["canApprove"]);
  assert.equal(result.detector.observedBaselineDecision, "allow");
  assert.equal(result.detector.observedDecision, "deny");
  assert.equal(result.detector.securityEffect, true);
  assert.equal(result.unsupportedCandidates.length, 1);
});
