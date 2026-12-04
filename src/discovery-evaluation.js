import { detectChange } from "./detection.js";
import { runFixture } from "./fixture-runner.js";
import { checkImpact } from "./impact.js";
import { packageFixtures } from "./package-fixtures.js";

export const GUIDED_FIXTURE_IDS = [
  "lodash-41721-string",
  "lodash-41721-plain-array",
  "lodash-41723-string",
  "lodash-41723-wrapped-array",
  "lodash-4181-wrapped-array",
];

export function evaluateDiscoveredLodash(
  analysis,
  fixtureId = "lodash-41721-string",
  runner = runFixture,
) {
  const specification = packageFixtures[fixtureId];
  if (!specification || (specification.functionName ?? "unset") !== "unset") {
    throw new Error(`No CodeQL-guided unset adapter for fixture: ${fixtureId}`);
  }
  if (analysis.packageVersion !== specification.packageVersion) {
    throw new Error(
      `Discovery adapter requires lodash ${specification.packageVersion}, got ${analysis.packageVersion}`,
    );
  }
  const supportedAdapter = {
    sourceFile: "lodash.js",
    internalFunction: "baseUnset",
    publicFunction: "lodash.unset",
    fixtureId,
  };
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

  const path = specification.focusedPath;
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
