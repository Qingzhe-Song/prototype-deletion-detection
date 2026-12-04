import { mkdir, writeFile } from "node:fs/promises";
import { compareWithSilentSpring } from "../src/silent-spring-comparison.js";

const results = compareWithSilentSpring();
await mkdir("results", { recursive: true });
await writeFile(
  "results/silent-spring-expanded.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `Silent Spring comparison: ${results.cases.length} cases, ${results.cases.filter((item) => item.silentSpring.operationFinding).length} operation findings; runtime confirmed ${results.cases.filter((item) => item.runtime.observedDeletion).length} deletion cases\n`,
);
