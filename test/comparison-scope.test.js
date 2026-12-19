import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { GUIDED_FIXTURE_IDS } from "../src/analysis/discovery.js";
import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "../src/fixtures/catalog.js";
import { packageFixtures } from "../src/fixtures/lodash-catalog.js";

test("comparison sets contain only intended deletions and stay separate", () => {
  assert.equal(Object.keys(fixtures).length, 10);
  assert.equal(
    new Set(Object.values(fixtures).map((fixture) => fixture.style)).size,
    10,
  );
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
  // Each case ID should belong to exactly one evaluation group.
  const ids = [
    ...Object.keys(fixtures),
    ...Object.keys(falsePositiveFixtures),
    ...Object.keys(assignmentControl),
  ];
  assert.equal(new Set(ids).size, ids.length);
});

test("fixture folders contain exactly the active cases for each type", () => {
  // Compare the files on disk with the entries that actually run.
  for (const [folder, catalog] of [
    ["intended-deletion", fixtures],
    ["false-positive", falsePositiveFixtures],
    ["control", assignmentControl],
  ]) {
    const files = readdirSync(new URL(`./fixtures/${folder}/`, import.meta.url))
      .filter((name) => name.endsWith(".js"))
      .map((name) => name.slice(0, -3))
      .sort();
    assert.deepEqual(files, Object.keys(catalog).sort());
    assert.ok(
      Object.values(catalog).every((fixture) =>
        fixture.module.includes(`/fixtures/${folder}/`),
      ),
    );
  }
  assert.deepEqual(
    readdirSync(new URL("./fixtures/", import.meta.url)).filter((name) =>
      name.endsWith(".js"),
    ),
    [],
  );
});
