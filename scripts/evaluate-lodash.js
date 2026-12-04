import { mkdir, writeFile } from "node:fs/promises";
import { detectChange } from "../src/detection.js";
import { runFixture } from "../src/fixture-runner.js";
import { checkImpact } from "../src/impact.js";
import { packageFixtures } from "../src/package-fixtures.js";

const cases = [];
for (const [fixtureId, specification] of Object.entries(packageFixtures)) {
  const run = runFixture(fixtureId, specification.focusedPath);
  const detection = detectChange(run, "deletion");
  const impact = checkImpact(run, detection);
  cases.push({
    fixtureId,
    package: "lodash",
    version: specification.packageVersion,
    function: specification.functionName ?? "unset",
    path: specification.focusedPath,
    expectedDeletion: impact.expectedDeletion,
    observedDeletion: impact.observedDeletion,
    expectedBaselineDecision: impact.expectedBaselineDecision,
    observedBaselineDecision: impact.observedBaselineDecision,
    expectedDecision: impact.expectedDecision,
    observedDecision: impact.observedDecision,
    securityEffect: impact.securityEffect,
    expectationsMet: impact.expectationsMet,
    removedProperties: detection.changes.removed,
    operationError: run.test.operationError,
  });
}
const results = {
  command: "npm run evaluate:lodash",
  nodeVersion: process.version,
  budgetDefinition: "One paired control and treated process per case.",
  cases,
};
await mkdir("results", { recursive: true });
await writeFile("results/lodash.json", `${JSON.stringify(results, null, 2)}\n`);
for (const item of cases) {
  process.stdout.write(
    `${item.fixtureId}: deletion=${item.observedDeletion}, ${item.observedBaselineDecision}->${item.observedDecision}\n`,
  );
}
