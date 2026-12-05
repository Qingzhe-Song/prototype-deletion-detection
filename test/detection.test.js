import assert from "node:assert/strict";
import test from "node:test";
import { comparePrototype, detectChange } from "../src/detector/detection.js";
import { runFixture } from "../src/fixtures/runner.js";

test("a property already absent before the operation is not a deletion", () => {
  assert.deepEqual(comparePrototype(["present"], ["present"]).removed, []);
  assert.equal(
    detectChange(runFixture("security-delete", "__proto__.missing"), "deletion")
      .finding,
    false,
  );
});

test("detects removal of an existing own prototype property", () => {
  const result = detectChange(
    runFixture("security-delete", "__proto__.canApprove"),
    "deletion",
  );
  assert.deepEqual(result.properties, ["canApprove"]);
});

test("distinguishes addition from deletion and no deletion", () => {
  const added = runFixture("assignment-positive", "__proto__.probe");
  assert.deepEqual(detectChange(added, "addition").properties, ["probe"]);
  assert.equal(detectChange(added, "deletion").finding, false);
  assert.equal(
    detectChange(runFixture("safe-delete", "__proto__.canApprove"), "deletion")
      .finding,
    false,
  );
});

test("observes Reflect deletion and deletion before a thrown error", () => {
  const reflected = runFixture("reflect-delete", "__proto__.canExport");
  assert.deepEqual(detectChange(reflected, "deletion").properties, [
    "canExport",
  ]);

  const thrown = runFixture("throw-after-delete", "__proto__.canExport");
  assert.match(thrown.test.operationError, /post-delete failure/);
  assert.deepEqual(detectChange(thrown, "deletion").properties, ["canExport"]);
});

test("restoration and deletion from a copy leave no net prototype removal", () => {
  for (const id of ["restored-delete", "copy-delete"]) {
    const run = runFixture(id, "__proto__.canApprove");
    assert.equal(detectChange(run, "deletion").finding, false, id);
  }
});
