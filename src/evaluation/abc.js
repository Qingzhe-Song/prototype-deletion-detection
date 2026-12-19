import { performance } from "node:perf_hooks";
import { detectChange } from "../detector/detection.js";
import { runFixture } from "../fixtures/runner.js";
import { fixtures, focusedDeletionPaths } from "../fixtures/catalog.js";
import { checkImpact } from "../detector/impact.js";

export const BUDGET_PER_FIXTURE = 4;
// A and B share inputs. B and C share the runtime check.
export const CONFIGURATIONS = {
  A: {
    name: "Injection-oriented inputs, addition check (A)",
    inputs: "injection-oriented",
    check: "addition",
  },
  B: {
    name: "Injection-oriented inputs, deletion check (B)",
    inputs: "injection-oriented",
    check: "deletion",
  },
  C: {
    name: "Deletion-focused inputs, deletion check (C)",
    inputs: "deletion-focused",
    check: "deletion",
  },
};

// Return the experiment’s fixed input sequence for one fixture.
export function generateInputs(fixtureId, kind) {
  const fixture = fixtures[fixtureId];
  if (!fixture) throw new Error(`Unknown fixture: ${fixtureId}`);
  if (kind === "injection-oriented") {
    return [
      "__proto__.probe",
      ["__proto__", "marker"],
      "__proto__.other",
      ["__proto__", "unused"],
    ];
  }
  if (kind === "deletion-focused") {
    return focusedDeletionPaths(fixtureId);
  }
  throw new Error(`Unknown input kind: ${kind}`);
}

export function evaluate() {
  const configurations = {};
  for (const [name, configuration] of Object.entries(CONFIGURATIONS)) {
    // Time each configuration independently, including its fixture processes.
    const started = performance.now();
    const cases = [];
    for (const fixtureId of Object.keys(fixtures)) {
      const inputs = generateInputs(fixtureId, configuration.inputs);
      for (const [index, path] of inputs.entries()) {
        const run = runFixture(fixtureId, path);
        const detection = detectChange(run, configuration.check);
        const impact = checkImpact(run, detection);
        // Record detector findings and expected outcomes for each individual execution.
        cases.push({
          fixtureId,
          inputIndex: index + 1,
          path,
          expectedDeletion: impact.expectedDeletion,
          observedDeletion: impact.observedDeletion,
          expectedBaselineDecision: impact.expectedBaselineDecision,
          observedBaselineDecision: impact.observedBaselineDecision,
          expectedDecision: impact.expectedDecision,
          observedDecision: impact.observedDecision,
          securityEffect: impact.securityEffect,
          expectationsMet: impact.expectationsMet,
          check: configuration.check,
          finding: detection.finding,
          matchedProperties: detection.properties,
          removedProperties: detection.changes.removed,
          addedProperties: detection.changes.added,
          operationError: run.test.operationError,
        });
      }
    }
    // Keep the first finding position alongside aggregate counts for each fixture.
    const perFixture = Object.fromEntries(
      Object.keys(fixtures).map((fixtureId) => {
        const ownCases = cases.filter((item) => item.fixtureId === fixtureId);
        return [
          fixtureId,
          {
            confirmedDeletions: ownCases.filter((item) => item.observedDeletion)
              .length,
            securityEffects: ownCases.filter((item) => item.securityEffect)
              .length,
            firstFindingExecution:
              ownCases.find((item) => item.finding)?.inputIndex ?? null,
          },
        ];
      }),
    );
    // One input consumes one budget slot and starts two subprocesses.
    configurations[name] = {
      ...configuration,
      budgetPerFixture: BUDGET_PER_FIXTURE,
      testExecutions: cases.length,
      subprocessExecutions: cases.length * 2,
      confirmedDeletions: Object.values(perFixture).reduce(
        (sum, item) => sum + item.confirmedDeletions,
        0,
      ),
      securityEffects: Object.values(perFixture).reduce(
        (sum, item) => sum + item.securityEffects,
        0,
      ),
      findings: cases.filter((item) => item.finding).length,
      fixturesWithConfirmedDeletion: Object.values(perFixture).filter(
        (item) => item.confirmedDeletions > 0,
      ).length,
      fixturesWithSecurityEffect: Object.values(perFixture).filter(
        (item) => item.securityEffects > 0,
      ).length,
      durationMs: Math.round(performance.now() - started),
      perFixture,
      cases,
    };
  }
  return {
    nodeVersion: process.version,
    budgetDefinition:
      "One test execution is one path on one fixture, with one matched control process and one treated process.",
    randomSeed: null,
    ordering: "Fixed input order; no randomization.",
    // Embed descriptions so the report can be read without loading the fixture catalog.
    fixtureDescriptions: Object.fromEntries(
      Object.entries(fixtures).map(([id, fixture]) => [
        id,
        fixture.description,
      ]),
    ),
    configurations,
  };
}
