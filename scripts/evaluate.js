import { mkdir, writeFile } from "node:fs/promises";
import { evaluate } from "../src/evaluation.js";

const results = evaluate();
await mkdir("results", { recursive: true });
await writeFile(
  "results/evaluation.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
for (const [name, configuration] of Object.entries(results.configurations)) {
  process.stdout.write(
    `${name}: ${configuration.findings} findings, ${configuration.confirmedDeletions} confirmed deletions, ${configuration.securityEffects} security effects in ${configuration.testExecutions} test executions\n`,
  );
}
