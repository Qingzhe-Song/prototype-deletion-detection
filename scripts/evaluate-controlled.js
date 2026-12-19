import { mkdir, writeFile } from "node:fs/promises";
import { evaluateControlledDeletions } from "../src/evaluation/controlled.js";

const results = evaluateControlledDeletions();
// Persist case evidence before signaling any failed expectations.
await mkdir("results", { recursive: true });
await writeFile(
  "results/controlled-deletions.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `Controlled deletion fixtures: ${results.summary.testsRun} tests, ${results.summary.detectedDeletions} deletions detected\n`,
);
if (!results.summary.expectationsMet) process.exitCode = 1;
