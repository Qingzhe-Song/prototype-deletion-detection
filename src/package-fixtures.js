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
};

export function getFixture(fixtureId) {
  return packageFixtures[fixtureId];
}
