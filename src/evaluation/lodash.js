import { detectChange } from "../detector/detection.js";
import { runFixture } from "../fixtures/runner.js";
import { checkImpact } from "../detector/impact.js";
import { packageFixtures } from "../fixtures/lodash-catalog.js";

export function evaluateLodashCases(fixtureIds, command, runner = runFixture) {
  // The caller selects the comparison set and its report command.
  const cases = fixtureIds.map((fixtureId) => {
    const specification = packageFixtures[fixtureId];
    if (!specification) throw new Error(`Unknown Lodash fixture: ${fixtureId}`);
    const run = runner(fixtureId, specification.focusedPath);
    const detection = detectChange(run, "deletion");
    const impact = checkImpact(run, detection);
    // Keep per-case metadata, runtime observations, and expected outcomes together.
    return {
      fixtureId,
      package: "lodash",
      version: specification.packageVersion,
      function: specification.functionName ?? "unset",
      path: specification.focusedPath,
      expectedDeletion: impact.expectedDeletion,
      observedDeletion: impact.observedDeletion,
      finding: detection.finding,
      expectedBaselineDecision: impact.expectedBaselineDecision,
      observedBaselineDecision: impact.observedBaselineDecision,
      expectedDecision: impact.expectedDecision,
      observedDecision: impact.observedDecision,
      securityEffect: impact.securityEffect,
      expectationsMet: impact.expectationsMet,
      removedProperties: detection.changes.removed,
      operationError: run.test.operationError,
    };
  });
  return {
    command,
    nodeVersion: process.version,
    budgetDefinition: "One paired control and treated process per case.",
    cases,
    // Expectations can pass for cases with or without a finding.
    summary: {
      testsRun: cases.length,
      detectedDeletions: cases.filter((item) => item.finding).length,
      expectationsMet: cases.every((item) => item.expectationsMet),
    },
  };
}
