import { mkdir, writeFile } from "node:fs/promises";
import { findLodashCandidates } from "../src/codeql-runner.js";
import { evaluateDiscoveredLodash } from "../src/discovery-evaluation.js";

const analysis = findLodashCandidates();
const results = {
  command: "npm run evaluate:discovery",
  ...evaluateDiscoveredLodash(analysis),
};
await mkdir("results", { recursive: true });
await writeFile(
  "results/discovery.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `CodeQL candidates: ${analysis.candidates.length}; selected: ${results.selectedCandidate?.functionName ?? "none"}; detector deletion: ${results.detector?.observedDeletion ?? "not run"}; decision: ${results.detector?.observedBaselineDecision ?? "n/a"}->${results.detector?.observedDecision ?? "n/a"}\n`,
);
