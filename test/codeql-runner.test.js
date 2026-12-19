import assert from "node:assert/strict";
import test from "node:test";
import {
  parseCandidateSarif,
  findLodashCandidates,
} from "../src/analysis/codeql-runner.js";

test("parses function and source location from CodeQL SARIF", () => {
  // Use a representative nested SARIF location without starting the CLI.
  const results = parseCandidateSarif({
    runs: [
      {
        results: [
          {
            message: {
              text: "Dynamic property deletion in function 'baseUnset' with key",
            },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: "lodash.js" },
                  region: { startLine: 4374 },
                },
              },
            ],
          },
        ],
      },
    ],
  });
  assert.deepEqual(results, [
    { functionName: "baseUnset", file: "lodash.js", line: 4374 },
  ]);
});

test("rejects incomplete CodeQL results and missing setup", () => {
  assert.throws(() => parseCandidateSarif({}), /missing runs/);
  assert.throws(
    () =>
      parseCandidateSarif({
        runs: [{ results: [{ message: { text: "unknown" } }] }],
      }),
    /missing a function name/,
  );
  assert.throws(
    // Force a missing CLI path so the assertion is independent of local setup.
    () => findLodashCandidates({ codeqlBin: "/missing/codeql" }),
    /CodeQL CLI not found/,
  );
});
