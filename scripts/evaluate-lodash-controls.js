import { mkdir, writeFile } from "node:fs/promises";
import { evaluateLodashCases } from "../src/lodash-evaluation.js";
import { LODASH_CONTROL_IDS } from "../src/package-fixtures.js";

const results = evaluateLodashCases(
  LODASH_CONTROL_IDS,
  "npm run evaluate:lodash-controls",
);
await mkdir("results", { recursive: true });
await writeFile(
  "results/lodash-controls.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `Lodash blocked-path controls: ${results.summary.testsRun} tests, ${results.summary.detectedDeletions} deletions detected\n`,
);
if (!results.summary.expectationsMet) process.exitCode = 1;
