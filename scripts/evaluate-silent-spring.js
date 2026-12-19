import { mkdir, writeFile } from "node:fs/promises";
import { compareWithSilentSpring } from "../src/analysis/silent-spring.js";

const results = compareWithSilentSpring();
// Persist both the static-analysis findings and the runtime observations.
await mkdir("results", { recursive: true });
await writeFile(
  "results/silent-spring-expanded.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `Silent Spring comparison: ${results.cases.length} deletion cases, ${results.cases.filter((item) => item.silentSpring.operationFinding).length} deletion-operation findings; assignment control finding: ${results.assignmentPositiveControl.operationFinding}\n`,
);
