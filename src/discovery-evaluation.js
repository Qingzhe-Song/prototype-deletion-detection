import { detectChange } from "./detection.js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runFixture } from "./fixture-runner.js";
import { fixtures } from "./fixtures.js";
import { checkImpact } from "./impact.js";
import { operationLine } from "./operation-location.js";
import { packageFixtures } from "./package-fixtures.js";

export const GUIDED_FIXTURE_IDS = [
  "lodash-41721-string",
  "lodash-41721-plain-array",
  "lodash-41723-string",
  "lodash-41723-wrapped-array",
  "lodash-4181-wrapped-array",
];

export function evaluateDiscoveredControlled(
  analysis,
  fixtureId,
  runner = runFixture,
) {
  const specification = fixtures[fixtureId];
  if (!specification)
    throw new Error(`Unknown controlled fixture: ${fixtureId}`);
  if (!Array.isArray(analysis.candidates))
    throw new Error("Controlled CodeQL analysis is missing candidates");
  const sourceFile = `${fixtureId}.js`;
  const source = readFileSync(
    fileURLToPath(new URL(specification.module, import.meta.url)),
    "utf8",
  );
  const isAssignmentControl = fixtureId === "assignment-positive";
  const line = operationLine(
    source,
    isAssignmentControl ? "assignment" : "deletion",
  );
  const fileCandidates = analysis.candidates.filter(
    (item) => path.posix.basename(item.file) === sourceFile,
  );
  const candidate = fileCandidates.find((item) => item.line === line);
  const base = {
    fixtureId,
    source: sourceFile,
    operationLine: line,
    expectedDeletion: specification.focusedDeletion,
    expectedBaselineDecision: specification.baselineDecision,
    expectedDecision: specification.focusedDecision,
    fileCandidates,
  };
  if (isAssignmentControl) {
    return {
      ...base,
      status: "assignment-positive-control",
      detectorExecuted: false,
    };
  }
  if (!candidate) {
    return {
      ...base,
      status: "no-operation-candidate",
      detectorExecuted: false,
    };
  }

  const inputPath =
    specification.focusedPath ?? `__proto__.${specification.target}`;
  const run = runner(fixtureId, inputPath);
  const detection = detectChange(run, "deletion");
  const impact = checkImpact(run, detection);
  return {
    ...base,
    status: "completed",
    detectorExecuted: true,
    selectedCandidate: candidate,
    detector: {
      path: inputPath,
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
