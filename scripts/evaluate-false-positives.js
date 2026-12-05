import { mkdir, writeFile } from "node:fs/promises";
import { evaluateFalsePositives } from "../src/evaluation/false-positives.js";

const results = evaluateFalsePositives();
await mkdir("results", { recursive: true });
await writeFile(
  "results/false-positives.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `False-positive controls: ${results.summary.testsRun} tests, ${results.summary.falsePositiveFindings} deletion findings\n`,
);
if (!results.summary.expectationsMet) process.exitCode = 1;
