import assert from "node:assert/strict";
import test from "node:test";
import { evaluateFalsePositives } from "../src/evaluation/false-positives.js";
import { falsePositiveFixtures } from "../src/fixtures/catalog.js";

test("five non-removal functions do not trigger prototype deletion findings", () => {
  assert.equal(Object.keys(falsePositiveFixtures).length, 5);
  const results = evaluateFalsePositives();
  assert.equal(results.summary.testsRun, 5);
  assert.equal(results.summary.falsePositiveFindings, 0);
  assert.equal(results.summary.expectationsMet, true);
  // Verify each case has no removal in addition to checking the summary.
  assert.ok(results.cases.every((item) => !item.observedDeletion));
  assert.ok(results.cases.every((item) => item.removedProperties.length === 0));
});
