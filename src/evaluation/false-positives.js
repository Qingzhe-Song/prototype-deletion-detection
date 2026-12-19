import { detectChange } from "../detector/detection.js";
import { runFixture } from "../fixtures/runner.js";
import { falsePositiveFixtures } from "../fixtures/catalog.js";
import { checkImpact } from "../detector/impact.js";

export function evaluateFalsePositives(runner = runFixture) {
  // Measure cases whose monitored prototype should retain its property names.
  const cases = Object.entries(falsePositiveFixtures).map(
    ([fixtureId, fixture]) => {
      const path = fixture.focusedPath ?? `__proto__.${fixture.target}`;
      const run = runner(fixtureId, path);
      const detection = detectChange(run, "deletion");
      const impact = checkImpact(run, detection);
      // Keep any operation error as case evidence alongside the detector result.
      return {
        fixtureId,
        description: fixture.description,
        path,
        expectedDeletion: false,
        observedDeletion: impact.observedDeletion,
        finding: detection.finding,
        removedProperties: detection.changes.removed,
        expectationsMet: impact.expectationsMet,
        operationError: run.test.operationError,
      };
    },
  );
  return {
    command: "npm run evaluate:false-positives",
    nodeVersion: process.version,
    cases,
    // A detector finding in this set counts as a false positive.
    summary: {
      testsRun: cases.length,
      falsePositiveFindings: cases.filter((item) => item.finding).length,
      expectationsMet: cases.every((item) => item.expectationsMet),
    },
  };
}
