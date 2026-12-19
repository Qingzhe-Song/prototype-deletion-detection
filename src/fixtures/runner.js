import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "./catalog.js";
import { packageFixtures } from "./lodash-catalog.js";

const worker = fileURLToPath(new URL("./worker.js", import.meta.url));

function execute(fixtureId, path, apply) {
  // Require a registered fixture ID before launching the worker.
  if (
    !Object.hasOwn(fixtures, fixtureId) &&
    !Object.hasOwn(falsePositiveFixtures, fixtureId) &&
    !Object.hasOwn(assignmentControl, fixtureId) &&
    !Object.hasOwn(packageFixtures, fixtureId)
  ) {
    throw new Error(`Unknown fixture: ${fixtureId}`);
  }
  // Serialize the input as one argument so array structure survives the process boundary.
  const result = spawnSync(
    process.execPath,
    [worker, fixtureId, JSON.stringify(path), apply ? "apply" : "control"],
    {
      encoding: "utf8",
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    },
  );
  // Process failures prevent the parent from reading a complete measurement.
  if (result.error || result.status !== 0) {
    throw new Error(
      `Fixture ${fixtureId} ${apply ? "test" : "control"} failed: ${result.error?.message ?? result.stderr.trim()}`,
    );
  }
  // The worker writes exactly one JSON measurement to standard output.
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error(`Fixture ${fixtureId} returned invalid JSON`);
  }
}

export function runFixture(fixtureId, path) {
  // Start a fresh process for each side of the pair to isolate prototype state.
  const control = execute(fixtureId, path, false);
  const test = execute(fixtureId, path, true);
  return { fixtureId, path, control, test };
}
