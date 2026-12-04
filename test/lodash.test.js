import assert from "node:assert/strict";
import test from "node:test";
import { detectChange } from "../src/detection.js";
import { runFixture } from "../src/fixture-runner.js";
import { checkImpact } from "../src/impact.js";
import { packageFixtures } from "../src/package-fixtures.js";

test("Lodash versions reproduce the original deletion, bypass, and patched control", () => {
  assert.equal(Object.keys(packageFixtures).length, 10);
  for (const [fixtureId, specification] of Object.entries(packageFixtures)) {
    const run = runFixture(fixtureId, specification.focusedPath);
    const detection = detectChange(run, "deletion");
    const impact = checkImpact(run, detection);
    assert.equal(
      impact.observedDeletion,
      specification.focusedDeletion,
      fixtureId,
    );
    assert.equal(impact.expectationsMet, true, fixtureId);
    assert.equal(
      impact.securityEffect,
      specification.focusedDeletion,
      fixtureId,
    );
  }
});

test("Lodash local deletion does not remove a prototype property", () => {
  const run = runFixture("lodash-41721-string", "local");
  const detection = detectChange(run, "deletion");
  const impact = checkImpact(run, detection);
  assert.equal(detection.finding, false);
  assert.equal(impact.securityEffect, false);
  assert.equal(impact.expectationsMet, true);
});
