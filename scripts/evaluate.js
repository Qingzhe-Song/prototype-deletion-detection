import { mkdir, writeFile } from "node:fs/promises";
import { evaluate } from "../src/evaluation/abc.js";

const results = evaluate();
// Write the full experiment before printing one summary line per configuration.
await mkdir("results", { recursive: true });
await writeFile(
  "results/evaluation.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
for (const configuration of Object.values(results.configurations)) {
  process.stdout.write(
    `${configuration.name}: ${configuration.findings} findings, ${configuration.confirmedDeletions} confirmed deletions, ${configuration.securityEffects} security effects in ${configuration.testExecutions} test executions\n`,
  );
}
