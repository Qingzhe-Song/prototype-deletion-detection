import { mkdir, writeFile } from "node:fs/promises";
import { evaluateLodashCases } from "../src/lodash-evaluation.js";
import { VULNERABLE_LODASH_IDS } from "../src/package-fixtures.js";

const results = evaluateLodashCases(
  VULNERABLE_LODASH_IDS,
  "npm run evaluate:lodash",
);
await mkdir("results", { recursive: true });
await writeFile("results/lodash.json", `${JSON.stringify(results, null, 2)}\n`);
process.stdout.write(
  `Lodash deletion cases: ${results.summary.testsRun} tests, ${results.summary.detectedDeletions} deletions detected\n`,
);
if (!results.summary.expectationsMet) process.exitCode = 1;
