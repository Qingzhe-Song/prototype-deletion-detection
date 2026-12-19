import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeDeletionSource, parseCandidateSarif } from "./codeql-runner.js";

const operations = [
  "delete prototype.marker",
  "delete prototype[property]",
  "Reflect.deleteProperty(prototype, property)",
  "delete prototype[2]",
  "Reflect.deleteProperty(prototype, property)",
];
const fixtureFile = "benchmark/seeded-deletions.js";

export function guideRealAppDeletions(checkout, revision, layout, workDir) {
  // Stage the pinned revision and synthetic benchmark code in the scratch directory.
  const source = join(workDir, "source");
  const archive = join(workDir, "source.tar");
  mkdirSync(source, { recursive: true });
  execFileSync("git", ["archive", `--output=${archive}`, revision], {
    cwd: checkout,
  });
  execFileSync("tar", ["-xf", archive, "-C", source]);
  mkdirSync(join(source, "benchmark"));

  const lines = ['"use strict";', ""];
  // Use the same subject and checkpoint ordering as the runtime probe.
  const sites = layout.flatMap((subject) =>
    operations.map((operation, index) => ({ subject, index, operation })),
  );
  const expected = sites.map(({ subject, index, operation }, site) => {
    const functionName = `deleteMarker${site + 1}`;
    // The generated operation is one line below the function declaration.
    const line = lines.length + 2;
    lines.push(
      `function ${functionName}(prototype, property) {`,
      `  return ${operation};`,
      "}",
      "",
    );
    return { subject, index, functionName, line };
  });
  // Expose the generated fixture functions for the runtime probe.
  lines.push(
    `module.exports = { ${expected.map(({ functionName }) => functionName).join(", ")} };`,
    "",
  );
  const modulePath = join(source, fixtureFile);
  writeFileSync(modulePath, lines.join("\n"));

  const { codeqlVersion, sarif } = analyzeDeletionSource(source, workDir);
  // Keep generated fixture findings separate from reports in application source.
  const results = sarif.runs.flatMap((run) => run.results ?? []);
  const selected = results.filter((result) => {
    const uri = result.locations?.[0]?.physicalLocation?.artifactLocation?.uri;
    return uri === fixtureFile || uri?.endsWith(`/${fixtureFile}`);
  });
  const candidates = parseCandidateSarif({ runs: [{ results: selected }] });
  const matching = new Map(
    candidates.map((candidate) => [candidate.functionName, candidate.line]),
  );
  // Require the function and operation line to agree before marking a fixture as flagged.
  const locations = expected.map(({ subject, index, functionName, line }) => ({
    subject,
    checkpointIndex: index,
    functionName,
    file: fixtureFile,
    line,
    flagged: matching.get(functionName) === line,
  }));
  return {
    codeqlVersion,
    modulePath,
    locations,
    appCandidateCount: results.length - selected.length,
  };
}
