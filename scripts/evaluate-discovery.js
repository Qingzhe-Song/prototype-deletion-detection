import { mkdir, writeFile } from "node:fs/promises";
import {
  findControlledCandidates,
  findLodashCandidates,
} from "../src/analysis/codeql-runner.js";
import {
  evaluateDiscoveredControlled,
  evaluateDiscoveredLodash,
  GUIDED_FIXTURE_IDS,
} from "../src/analysis/discovery.js";
import { fixtures } from "../src/fixtures/catalog.js";
import { packageFixtures } from "../src/fixtures/lodash-catalog.js";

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
const controlledAnalysis = findControlledCandidates();
const controlledCases = Object.keys(fixtures).map((fixtureId) =>
  evaluateDiscoveredControlled(controlledAnalysis, fixtureId),
);
const results = {
  command: "npm run evaluate:discovery",
  codeqlVersion: Object.values(analyses)[0].codeqlVersion,
  analyses,
  cases,
  controlledAnalysis,
  controlledCases,
};
await mkdir("results", { recursive: true });
await writeFile(
  "results/discovery.json",
  `${JSON.stringify(results, null, 2)}\n`,
);
process.stdout.write(
  `CodeQL-guided controlled cases: ${controlledCases.length}; candidates at tested operations: ${controlledCases.filter((item) => item.selectedCandidate).length}; confirmed deletions: ${controlledCases.filter((item) => item.detector?.observedDeletion).length}; security effects: ${controlledCases.filter((item) => item.detector?.securityEffect).length}\nCodeQL-guided Lodash cases: ${cases.length}; confirmed deletions: ${cases.filter((item) => item.detector?.observedDeletion).length}; security effects: ${cases.filter((item) => item.detector?.securityEffect).length}\n`,
);
