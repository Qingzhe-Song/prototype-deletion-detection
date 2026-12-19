// Keep the pinned dependency versions and expected outcomes with the fixture IDs.
export const packageFixtures = {
  "lodash-41721-string": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41721",
    packageVersion: "4.17.21",
    target: "canApprove",
    focusedPath: "__proto__.canApprove",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Original vulnerable lodash release with a string path.",
  },
  "lodash-41723-string": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41723",
    packageVersion: "4.17.23",
    target: "canApprove",
    focusedPath: "__proto__.canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Initial fix blocks the string path.",
  },
  "lodash-41723-wrapped-array": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41723",
    packageVersion: "4.17.23",
    target: "canApprove",
    focusedPath: [["__proto__"], "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Array-wrapped segment bypasses the initial fix.",
  },
  "lodash-4181-wrapped-array": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-4181",
    packageVersion: "4.18.1",
    target: "canApprove",
    focusedPath: [["__proto__"], "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Patched release blocks the wrapped array path.",
  },
  "lodash-41721-plain-array": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41721",
    packageVersion: "4.17.21",
    target: "canApprove",
    focusedPath: ["__proto__", "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Original vulnerable release accepts a plain array path.",
  },
  "lodash-41723-plain-array": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41723",
    packageVersion: "4.17.23",
    target: "canApprove",
    focusedPath: ["__proto__", "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Initial fix blocks a plain array path.",
  },
  "lodash-4181-string": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-4181",
    packageVersion: "4.18.1",
    target: "canApprove",
    focusedPath: "__proto__.canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Patched release blocks a string path.",
  },
  "lodash-4181-plain-array": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-4181",
    packageVersion: "4.18.1",
    target: "canApprove",
    focusedPath: ["__proto__", "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Patched release blocks a plain array path.",
  },
  "lodash-41721-omit-string": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-41721",
    packageVersion: "4.17.21",
    functionName: "omit",
    target: "__dppProbe",
    focusedPath: "__proto__.__dppProbe",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description:
      "Original vulnerable omit removes a test-owned built-in property.",
  },
  "lodash-4181-omit-string": {
    module: "./adapters/lodash-unset.js",
    packageAlias: "lodash-4181",
    packageVersion: "4.18.1",
    functionName: "omit",
    target: "__dppProbe",
    focusedPath: "__proto__.__dppProbe",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Patched omit preserves the test-owned built-in property.",
  },
};

// Derive both evaluation groups from the same expectations.
export const VULNERABLE_LODASH_IDS = Object.keys(packageFixtures).filter(
  (fixtureId) => packageFixtures[fixtureId].focusedDeletion,
);

export const LODASH_CONTROL_IDS = Object.keys(packageFixtures).filter(
  (fixtureId) => !packageFixtures[fixtureId].focusedDeletion,
);

export function getFixture(fixtureId) {
  return packageFixtures[fixtureId];
}
