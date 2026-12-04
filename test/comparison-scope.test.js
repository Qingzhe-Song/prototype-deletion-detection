import assert from "node:assert/strict";
import test from "node:test";
import { GUIDED_FIXTURE_IDS } from "../src/discovery-evaluation.js";
import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "../src/fixtures.js";
import { packageFixtures } from "../src/package-fixtures.js";

test("comparison sets contain only intended deletions and stay separate", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  assert.equal(Object.keys(falsePositiveFixtures).length, 5);
  assert.equal(GUIDED_FIXTURE_IDS.length, 4);
  assert.ok(Object.values(fixtures).every((item) => item.focusedDeletion));
  assert.ok(
    Object.values(falsePositiveFixtures).every((item) => !item.focusedDeletion),
  );
  assert.ok(
    GUIDED_FIXTURE_IDS.every((fixtureId) =>
      Boolean(packageFixtures[fixtureId]?.focusedDeletion),
    ),
  );
  const ids = [
    ...Object.keys(fixtures),
    ...Object.keys(falsePositiveFixtures),
    ...Object.keys(assignmentControl),
  ];
  assert.equal(new Set(ids).size, ids.length);
});
