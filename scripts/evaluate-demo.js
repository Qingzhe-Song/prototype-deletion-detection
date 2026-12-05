import { mkdir, writeFile } from "node:fs/promises";
import { runComparison } from "../src/consequence-demo/scenario.js";

const results = runComparison();
await mkdir("results", { recursive: true });
await writeFile(
  "results/consequence-demo.json",
  `${JSON.stringify({ command: "npm run evaluate:demo", ...results }, null, 2)}\n`,
);
for (const item of results.cases) {
  process.stdout.write(
    `Lodash ${item.lodashVersion}: access ${item.before.access} → ${item.after.access}; removed ${item.detector.removedProperties.join(", ") || "nothing"}\n`,
  );
}
