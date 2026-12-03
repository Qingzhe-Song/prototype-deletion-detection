import assert from "node:assert/strict";
import test from "node:test";
import { comparePrototype, detectChange } from "../src/detection.js";
import { runFixture } from "../src/fixture-runner.js";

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
