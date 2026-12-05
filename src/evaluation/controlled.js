import { detectChange } from "../detector/detection.js";
import { runFixture } from "../fixtures/runner.js";
import { fixtures } from "../fixtures/catalog.js";
import { checkImpact } from "../detector/impact.js";

export function evaluateControlledDeletions(runner = runFixture) {
  const cases = Object.entries(fixtures).map(([fixtureId, fixture]) => {
    const path = fixture.focusedPath ?? `__proto__.${fixture.target}`;
    const run = runner(fixtureId, path);
    const detection = detectChange(run, "deletion");
    const impact = checkImpact(run, detection);
    return {
      fixtureId,
      style: fixture.style,
      description: fixture.description,
      path,
      expectedDeletion: true,
      observedDeletion: impact.observedDeletion,
      finding: detection.finding,
      removedProperties: detection.changes.removed,
      expectationsMet: impact.expectationsMet,
      operationError: run.test.operationError,
    };
  });
  return {
    command: "npm run evaluate:controlled",
    nodeVersion: process.version,
    cases,
    summary: {
      testsRun: cases.length,
      detectedDeletions: cases.filter((item) => item.finding).length,
      expectationsMet: cases.every((item) => item.expectationsMet),
    },
  };
}
