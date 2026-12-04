import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
} from "./fixtures.js";
import { packageFixtures } from "./package-fixtures.js";

const [fixtureId, pathJson, applyFlag] = process.argv.slice(2);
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
  const before = Object.getOwnPropertyNames(fixture.prototype);
  let operationError = null;
  if (applyFlag === "apply") {
    try {
      fixture.apply(JSON.parse(pathJson));
    } catch (error) {
      operationError = `${error.name}: ${error.message}`;
    }
  }
  const after = Object.getOwnPropertyNames(fixture.prototype);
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
