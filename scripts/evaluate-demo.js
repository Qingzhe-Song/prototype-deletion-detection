import { mkdir, writeFile } from "node:fs/promises";
import { runDemoSequence } from "../src/consequence-demo/access-gate.js";

const results = runDemoSequence();
// Record the demo’s observed states in the same format as other evaluations.
await mkdir("results", { recursive: true });
await writeFile(
  "results/consequence-demo.json",
  `${JSON.stringify({ command: "npm run evaluate:demo", ...results }, null, 2)}\n`,
);
process.stdout.write(
  `Protected page: HTTP ${results.before.pageStatus} before deletion → HTTP ${results.afterDeletion.pageStatus} after deletion → HTTP ${results.afterReset.pageStatus} after reset; detector removed ${results.afterDeletion.lastDeletion.removedProperties.join(", ")}\n`,
);
