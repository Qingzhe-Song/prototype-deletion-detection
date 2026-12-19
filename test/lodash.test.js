import assert from "node:assert/strict";
import test from "node:test";
import { detectChange } from "../src/detector/detection.js";
import { runFixture } from "../src/fixtures/runner.js";
import { checkImpact } from "../src/detector/impact.js";
import {
  LODASH_CONTROL_IDS,
  packageFixtures,
  VULNERABLE_LODASH_IDS,
} from "../src/fixtures/lodash-catalog.js";

test("Lodash versions reproduce the original deletion, bypass, and patched control", () => {
  assert.equal(Object.keys(packageFixtures).length, 10);
  assert.equal(VULNERABLE_LODASH_IDS.length, 4);
  assert.equal(LODASH_CONTROL_IDS.length, 6);
  // Check each run against its recorded catalog expectations.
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
  // The monitored prototype should retain its keys when the subject changes.
  assert.equal(detection.finding, false);
  assert.equal(impact.securityEffect, false);
  assert.equal(impact.expectationsMet, true);
});
