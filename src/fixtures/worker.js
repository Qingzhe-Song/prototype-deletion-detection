import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "./catalog.js";
import { packageFixtures } from "./lodash-catalog.js";

const [fixtureId, pathJson, applyFlag] = process.argv.slice(2);
// Resolve the fixture from the same catalogs used by the parent process.
const specification =
  fixtures[fixtureId] ??
  falsePositiveFixtures[fixtureId] ??
  assignmentControl[fixtureId] ??
  packageFixtures[fixtureId];
if (!specification) {
  process.stderr.write(`Unknown fixture: ${fixtureId}\n`);
  process.exitCode = 2;
} else {
  const fixtureModule = await import(specification.module);
  const fixture = fixtureModule.createFixture(fixtureId);
  // Snapshot own names, including non-enumerable properties.
  const before = Object.getOwnPropertyNames(fixture.prototype);
  let operationError = null;
  if (applyFlag === "apply") {
    try {
      fixture.apply(JSON.parse(pathJson));
    } catch (error) {
      operationError = `${error.name}: ${error.message}`;
    }
  }
  // Collect the second snapshot even when the operation throws.
  const after = Object.getOwnPropertyNames(fixture.prototype);
  // Record policy errors as observations so the worker can still return the snapshots.
  let decision;
  try {
    decision = fixture.decision();
  } catch (error) {
    decision = `${error.name}: ${error.message}`;
  }
  process.stdout.write(
    JSON.stringify({ before, after, decision, operationError }),
  );
}
