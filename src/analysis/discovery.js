import { detectChange } from "../detector/detection.js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runFixture } from "../fixtures/runner.js";
import { fixtures } from "../fixtures/catalog.js";
import { checkImpact } from "../detector/impact.js";
import { operationLine } from "./operation-location.js";
import {
  packageFixtures,
  VULNERABLE_LODASH_IDS,
} from "../fixtures/lodash-catalog.js";

export const GUIDED_FIXTURE_IDS = VULNERABLE_LODASH_IDS;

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
  // Resolve the original fixture while matching the staged filename in SARIF.
  const sourceFile = `${fixtureId}.js`;
  const source = readFileSync(
    fileURLToPath(new URL(specification.module, import.meta.url)),
    "utf8",
  );
  const line = operationLine(source, "deletion");
  const fileCandidates = analysis.candidates.filter(
    (item) => path.posix.basename(item.file) === sourceFile,
  );
  // The expected operation needs its own finding even if the file has other results.
  const candidate = fileCandidates.find((item) => item.line === line);
  const base = {
    fixtureId,
    style: specification.style,
    source: sourceFile,
    operationLine: line,
    expectedDeletion: specification.focusedDeletion,
    expectedBaselineDecision: specification.baselineDecision,
    expectedDecision: specification.focusedDecision,
    fileCandidates,
  };
  // Return the static evidence when the runtime check is skipped.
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
  // Compare the observed state and decision with the fixture expectations.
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
  const functionName = specification?.functionName ?? "unset";
  if (!specification || !["unset", "omit"].includes(functionName)) {
    throw new Error(
      `No CodeQL-guided Lodash adapter for fixture: ${fixtureId}`,
    );
  }
  // Keep static and runtime results tied to the same installed version.
  if (analysis.packageVersion !== specification.packageVersion) {
    throw new Error(
      `Discovery adapter requires lodash ${specification.packageVersion}, got ${analysis.packageVersion}`,
    );
  }
  const supportedAdapter = {
    sourceFile: "lodash.js",
    internalFunction: "baseUnset",
    publicFunction: `lodash.${functionName}`,
    fixtureId,
  };
  const candidate = analysis.candidates.find(
    (item) =>
      item.file === supportedAdapter.sourceFile &&
      item.functionName === supportedAdapter.internalFunction,
  );
  // Preserve the static findings outside the selected fixture in the report.
  const base = {
    ...analysis,
    query: "codeql/DeletionCandidate.ql",
    supportedAdapter,
    unsupportedCandidates: analysis.candidates.filter(
      (item) => item !== candidate,
    ),
  };
  // An analysis can complete successfully without a fixture match.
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
  // The runtime report records any operation error along with the observations.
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
