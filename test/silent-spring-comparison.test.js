import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseSilentSpringSarif,
  operationLine,
} from "../src/analysis/silent-spring.js";

test("reads assignment locations from Silent Spring SARIF", () => {
  // Keep this parser check independent of an installed CodeQL CLI.
  const reports = parseSilentSpringSarif({
    runs: [
      {
        results: [
          {
            message: { text: "This assignment may alter Object.prototype" },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: "assignment-positive.js" },
                  region: { startLine: 5 },
                },
              },
            ],
          },
        ],
      },
    ],
  });
  assert.deepEqual(reports, [
    {
      file: "assignment-positive.js",
      line: 5,
      message: "This assignment may alter Object.prototype",
    },
  ]);
});

test("locates the tested operation in controlled and Lodash source", () => {
  const assignment = readFileSync(
    new URL("./fixtures/control/assignment-positive.js", import.meta.url),
    "utf8",
  );
  const lodash = readFileSync(
    new URL("../node_modules/lodash-41721/lodash.js", import.meta.url),
    "utf8",
  );
  // Assert one-based line positions so they can be compared directly with SARIF.
  assert.equal(operationLine(assignment, "assignment"), 5);
  assert.equal(operationLine(lodash, "lodash"), 4374);
  for (const [version, expectedLine] of [
    ["41723", 4413],
    ["4181", 4405],
  ]) {
    const source = readFileSync(
      new URL(`../node_modules/lodash-${version}/lodash.js`, import.meta.url),
      "utf8",
    );
    assert.equal(operationLine(source, "lodash"), expectedLine);
  }
  assert.throws(
    () => operationLine("const safe = true;", "deletion"),
    /Could not locate/,
  );
});
