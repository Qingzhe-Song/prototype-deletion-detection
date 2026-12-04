import { mkdir, writeFile } from "node:fs/promises";
import { findLodashCandidates } from "../src/codeql-runner.js";
import {
  evaluateDiscoveredLodash,
  GUIDED_FIXTURE_IDS,
} from "../src/discovery-evaluation.js";
import { packageFixtures } from "../src/package-fixtures.js";

const analyses = Object.fromEntries(
  [
    ...new Set(
      GUIDED_FIXTURE_IDS.map(
        (fixtureId) => packageFixtures[fixtureId].packageAlias,
      ),
    ),
  ].map((packageAlias) => [
    packageAlias,
    findLodashCandidates({ packageAlias }),
  ]),
);
const cases = GUIDED_FIXTURE_IDS.map((fixtureId) =>
  evaluateDiscoveredLodash(
    analyses[packageFixtures[fixtureId].packageAlias],
    fixtureId,
  ),
);
const results = {
  command: "npm run evaluate:discovery",
  codeqlVersion: Object.values(analyses)[0].codeqlVersion,
  analyses,
  cases,
};
await mkdir("results", { recursive: true });
await writeFile(
  "results/discovery.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `CodeQL-guided cases: ${cases.length}; confirmed deletions: ${cases.filter((item) => item.detector?.observedDeletion).length}; security effects: ${cases.filter((item) => item.detector?.securityEffect).length}\n`,
);
