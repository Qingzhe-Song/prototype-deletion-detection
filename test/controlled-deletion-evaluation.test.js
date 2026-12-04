import assert from "node:assert/strict";
import test from "node:test";
import { evaluateControlledDeletions } from "../src/controlled-deletion-evaluation.js";
import { fixtures } from "../src/fixtures.js";

test("all ten controlled deletion functions remove the monitored prototype property", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  const results = evaluateControlledDeletions();
  assert.equal(results.summary.testsRun, 10);
  assert.equal(results.summary.detectedDeletions, 10);
  assert.equal(results.summary.expectationsMet, true);
  assert.ok(results.cases.every((item) => item.observedDeletion));
  assert.ok(results.cases.every((item) => item.removedProperties.length > 0));
});
