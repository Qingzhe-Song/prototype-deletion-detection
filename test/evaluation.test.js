import assert from "node:assert/strict";
import test from "node:test";
import {
  CONFIGURATIONS,
  evaluate,
  generateInputs,
} from "../src/evaluation/abc.js";
import { fixtures } from "../src/fixtures/catalog.js";

test("A and B use identical inputs; B and C use identical checks", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  // Verify that the configuration relationship holds for every fixture.
  for (const id of Object.keys(fixtures)) {
    assert.deepEqual(
      generateInputs(id, CONFIGURATIONS.A.inputs),
      generateInputs(id, CONFIGURATIONS.B.inputs),
    );
    // Keep the per-fixture budget fixed and count inputs in their original representations.
    const deletionPaths = generateInputs(id, CONFIGURATIONS.C.inputs);
    assert.equal(deletionPaths.length, 4);
    assert.equal(
      new Set(deletionPaths.map((path) => JSON.stringify(path))).size,
      4,
    );
  }
  assert.equal(CONFIGURATIONS.B.check, CONFIGURATIONS.C.check);
});

test("evaluation keeps budgets equal and reports per-case expectations", () => {
  const result = evaluate();
  // Verify that each configuration used the same execution budget.
  for (const configuration of Object.values(result.configurations)) {
    assert.equal(configuration.testExecutions, 40);
    assert.ok(configuration.cases.every((item) => item.expectationsMet));
  }
  assert.equal(
    result.configurations.C.perFixture["security-delete"].securityEffects,
    4,
  );
  assert.equal(
    result.configurations.C.perFixture["no-impact-delete"].securityEffects,
    0,
  );
  // Check the per-fixture counts as well as the configuration total.
  assert.ok(
    Object.values(result.configurations.C.perFixture).every(
      (item) => item.confirmedDeletions === 4,
    ),
  );
  assert.equal(
    result.configurations.C.perFixture["array-only-delete"]
      .firstFindingExecution,
    1,
  );
  assert.equal(
    result.configurations.C.perFixture["denylist-delete"].securityEffects,
    4,
  );
  assert.equal(result.configurations.C.confirmedDeletions, 40);
  assert.equal(result.configurations.C.findings, 40);
  assert.ok(
    result.configurations.C.cases.every(
      (item) => item.expectedDeletion && item.observedDeletion && item.finding,
    ),
  );
});
