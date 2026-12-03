import { detectChange } from "./detection.js";
import { runFixture } from "./fixture-runner.js";
import { checkImpact } from "./impact.js";
import { packageFixtures } from "./package-fixtures.js";

const supportedAdapter = {
  sourceFile: "lodash.js",
  internalFunction: "baseUnset",
  publicFunction: "lodash.unset",
  fixtureId: "lodash-41721-string",
};

export function evaluateDiscoveredLodash(analysis, runner = runFixture) {
  if (analysis.packageVersion !== "4.17.21") {
    throw new Error(
      `Discovery adapter requires lodash 4.17.21, got ${analysis.packageVersion}`,
    );
  }
  const candidate = analysis.candidates.find(
    (item) =>
      item.file === supportedAdapter.sourceFile &&
      item.functionName === supportedAdapter.internalFunction,
  );
  const base = {
    ...analysis,
    query: "codeql/DeletionCandidate.ql",
    supportedAdapter,
    unsupportedCandidates: analysis.candidates.filter(
      (item) => item !== candidate,
    ),
  };
  if (!candidate) {
    return {
      ...base,
      status: "no-supported-candidate",
      detectorExecuted: false,
    };
  }

  const path = packageFixtures[supportedAdapter.fixtureId].focusedPath;
  const run = runner(supportedAdapter.fixtureId, path);
  const detection = detectChange(run, "deletion");
  const impact = checkImpact(run, detection);
  return {
    ...base,
    status: "completed",
    detectorExecuted: true,
    selectedCandidate: candidate,
    detector: {
      fixtureId: supportedAdapter.fixtureId,
      path,
      finding: detection.finding,
      removedProperties: detection.changes.removed,
      expectedDeletion: impact.expectedDeletion,
      observedDeletion: impact.observedDeletion,
      expectedBaselineDecision: impact.expectedBaselineDecision,
      observedBaselineDecision: impact.observedBaselineDecision,
      expectedDecision: impact.expectedDecision,
      observedDecision: impact.observedDecision,
      securityEffect: impact.securityEffect,
      expectationsMet: impact.expectationsMet,
      operationError: run.test.operationError,
    },
  };
}
