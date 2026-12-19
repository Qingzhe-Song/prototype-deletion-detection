import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  evaluateDiscoveredControlled,
  evaluateDiscoveredLodash,
  GUIDED_FIXTURE_IDS,
} from "../src/analysis/discovery.js";
import { operationLine } from "../src/analysis/operation-location.js";

const unrelated = { functionName: "hashDelete", file: "lodash.js", line: 1980 };
const supported = { functionName: "baseUnset", file: "lodash.js", line: 4374 };

test("four guided Lodash cases all have expected prototype deletion", () => {
  assert.equal(GUIDED_FIXTURE_IDS.length, 4);
  assert.equal(new Set(GUIDED_FIXTURE_IDS).size, 4);
  assert.ok(GUIDED_FIXTURE_IDS.includes("lodash-41723-wrapped-array"));
  assert.ok(GUIDED_FIXTURE_IDS.includes("lodash-41721-omit-string"));
});

test("controlled discovery does not run without an operation candidate", () => {
  let calls = 0;
  // Count runner calls to verify the static check can skip execution.
  const runner = () => {
    calls += 1;
  };
  const missing = evaluateDiscoveredControlled(
    { candidates: [] },
    "security-delete",
    runner,
  );
  assert.equal(missing.status, "no-operation-candidate");
  assert.equal(missing.expectedDeletion, true);
  assert.equal(missing.detectorExecuted, false);
  assert.equal(calls, 0);
});

test("controlled CodeQL candidates reach runtime deletion checks", () => {
  // Represent the selected locations using an in-memory candidate list.
  const analysis = {
    candidates: ["security-delete", "no-impact-delete", "reflect-delete"].map(
      (fixtureId) => {
        const file = `${fixtureId}.js`;
        const source = readFileSync(
          new URL(`./fixtures/intended-deletion/${file}`, import.meta.url),
          "utf8",
        );
        return { file, line: operationLine(source, "deletion") };
      },
    ),
  };
  const positive = evaluateDiscoveredControlled(analysis, "security-delete");
  const second = evaluateDiscoveredControlled(analysis, "no-impact-delete");
  const reflected = evaluateDiscoveredControlled(analysis, "reflect-delete");
  assert.equal(positive.status, "completed");
  assert.equal(positive.detector.observedDeletion, true);
  assert.equal(positive.detector.securityEffect, true);
  assert.deepEqual(positive.detector.removedProperties, ["canApprove"]);
  assert.equal(second.status, "completed");
  assert.equal(second.detector.observedDeletion, true);
  assert.equal(second.detector.securityEffect, false);
  assert.equal(reflected.status, "completed");
  assert.deepEqual(reflected.detector.removedProperties, ["canExport"]);
});

test("does not run the detector without a supported CodeQL candidate", () => {
  // Track calls independently of the reported execution flag.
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
  // Keep unrelated static findings available for review.
  assert.equal(result.unsupportedCandidates.length, 1);
});

test("guided omit adapter confirms the vulnerable Lodash deletion", () => {
  const result = evaluateDiscoveredLodash(
    { packageVersion: "4.17.21", candidates: [supported] },
    "lodash-41721-omit-string",
  );
  assert.equal(result.supportedAdapter.publicFunction, "lodash.omit");
  assert.equal(result.detector.observedDeletion, true);
  assert.deepEqual(result.detector.removedProperties, ["__dppProbe"]);
});
