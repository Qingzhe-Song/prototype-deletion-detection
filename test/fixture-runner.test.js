import assert from "node:assert/strict";
import test from "node:test";
import { runFixture } from "../src/fixtures/runner.js";

test("runs treated and control cases with equivalent fresh fixtures", () => {
  const result = runFixture("security-delete", "__proto__.canApprove");
  // Both processes should begin with identical property-name snapshots.
  assert.deepEqual(result.control.before, result.test.before);
  assert.equal(result.control.decision, "allow");
  assert.equal(result.test.decision, "deny");
});

test("isolates repeated runs", () => {
  runFixture("security-delete", "__proto__.canApprove");
  // The later process should start with the original fixture property.
  const later = runFixture("security-delete", "__proto__.missing");
  assert.ok(later.test.before.includes("canApprove"));
  assert.ok(later.test.after.includes("canApprove"));
});
