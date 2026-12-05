import assert from "node:assert/strict";
import test from "node:test";
import { detectChange } from "../src/detector/detection.js";
import { runFixture } from "../src/fixtures/runner.js";
import { checkImpact } from "../src/detector/impact.js";

function assess(fixtureId, path) {
  const run = runFixture(fixtureId, path);
  return checkImpact(run, detectChange(run, "deletion"));
}

test("deletion changes the approval decision under matched conditions", () => {
  const impact = assess("security-delete", "__proto__.canApprove");
  assert.equal(impact.expectedBaselineDecision, "allow");
  assert.equal(impact.observedDecision, "deny");
  assert.equal(impact.securityEffect, true);
  assert.equal(impact.expectationsMet, true);
});

test("deletion without observed security effect remains distinct", () => {
  const impact = assess("no-impact-delete", "__proto__.auditLabel");
  assert.equal(impact.observedDeletion, true);
  assert.equal(impact.securityEffect, false);
  assert.equal(impact.expectationsMet, true);
});

test("no-deletion baseline leaves the decision unchanged", () => {
  const impact = assess("safe-delete", "__proto__.canApprove");
  assert.equal(impact.observedDeletion, false);
  assert.equal(impact.decisionChanged, false);
  assert.equal(impact.expectationsMet, true);
});
