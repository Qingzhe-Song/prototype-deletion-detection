import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "./fixtures.js";
import { packageFixtures } from "./package-fixtures.js";

const worker = fileURLToPath(new URL("./fixture-worker.js", import.meta.url));

function execute(fixtureId, path, apply) {
  if (
    !Object.hasOwn(fixtures, fixtureId) &&
    !Object.hasOwn(falsePositiveFixtures, fixtureId) &&
    !Object.hasOwn(assignmentControl, fixtureId) &&
    !Object.hasOwn(packageFixtures, fixtureId)
  ) {
    throw new Error(`Unknown fixture: ${fixtureId}`);
  }
  const result = spawnSync(
    process.execPath,
    [worker, fixtureId, JSON.stringify(path), apply ? "apply" : "control"],
    {
      encoding: "utf8",
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    },
  );
  if (result.error || result.status !== 0) {
    throw new Error(
      `Fixture ${fixtureId} ${apply ? "test" : "control"} failed: ${result.error?.message ?? result.stderr.trim()}`,
    );
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error(`Fixture ${fixtureId} returned invalid JSON`);
  }
}

export function runFixture(fixtureId, path) {
  const control = execute(fixtureId, path, false);
  const test = execute(fixtureId, path, true);
  return { fixtureId, path, control, test };
}
