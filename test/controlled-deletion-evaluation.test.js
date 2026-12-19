import assert from "node:assert/strict";
import test from "node:test";
import { evaluateControlledDeletions } from "../src/evaluation/controlled.js";
import { fixtures } from "../src/fixtures/catalog.js";

test("all ten controlled deletion functions remove the monitored prototype property", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  const results = evaluateControlledDeletions();
  assert.equal(results.summary.testsRun, 10);
  assert.equal(results.summary.detectedDeletions, 10);
  assert.equal(results.summary.expectationsMet, true);
  // Check the recorded cases as well as the aggregate totals.
  assert.ok(results.cases.every((item) => item.observedDeletion));
  assert.ok(results.cases.every((item) => item.removedProperties.length > 0));
});
