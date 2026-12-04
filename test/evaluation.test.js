import assert from "node:assert/strict";
import test from "node:test";
import { CONFIGURATIONS, evaluate, generateInputs } from "../src/evaluation.js";
import { fixtures } from "../src/fixtures.js";

test("A and B use identical inputs; B and C use identical checks", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  for (const id of Object.keys(fixtures)) {
    assert.deepEqual(
      generateInputs(id, CONFIGURATIONS.A.inputs),
      generateInputs(id, CONFIGURATIONS.B.inputs),
    );
  }
  assert.equal(CONFIGURATIONS.B.check, CONFIGURATIONS.C.check);
});

test("evaluation keeps budgets equal and reports per-case expectations", () => {
  const result = evaluate();
  for (const configuration of Object.values(result.configurations)) {
    assert.equal(configuration.testExecutions, 40);
    assert.ok(configuration.cases.every((item) => item.expectationsMet));
  }
  assert.equal(
    result.configurations.C.perFixture["security-delete"].securityEffects,
    2,
  );
  assert.equal(
    result.configurations.C.perFixture["no-impact-delete"].securityEffects,
    0,
  );
  assert.equal(
    result.configurations.C.perFixture["safe-delete"].confirmedDeletions,
    0,
  );
  assert.equal(
    result.configurations.C.perFixture["array-only-delete"]
      .firstFindingExecution,
    4,
  );
  assert.equal(
    result.configurations.C.perFixture["denylist-delete"].securityEffects,
    2,
  );
  assert.equal(
    result.configurations.C.perFixture["restored-delete"].confirmedDeletions,
    0,
  );
});
