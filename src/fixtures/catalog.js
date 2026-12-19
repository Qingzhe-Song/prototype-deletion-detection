// Record the target and expected decisions for each synthetic positive case.
export const fixtures = {
  "security-delete": {
    module: "../../test/fixtures/intended-deletion/security-delete.js",
    style: "fixed dot-property delete",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description:
      "Dot-property deletion of inherited canApprove denies an approval request.",
  },
  "no-impact-delete": {
    module: "../../test/fixtures/intended-deletion/no-impact-delete.js",
    style: "Object.getPrototypeOf lookup",
    target: "auditLabel",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: true,
    description:
      "Direct prototype lookup and deletion of auditLabel leave the role check unchanged.",
  },
  "denylist-delete": {
    module: "../../test/fixtures/intended-deletion/denylist-delete.js",
    style: "own-property-guarded delete",
    target: "blocked",
    baselineDecision: "deny",
    focusedDecision: "allow",
    focusedDeletion: true,
    description:
      "An own-property guard permits deletion of an inherited block flag.",
  },
  "reflect-delete": {
    module: "../../test/fixtures/intended-deletion/reflect-delete.js",
    style: "Reflect.deleteProperty call",
    target: "canExport",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description:
      "Reflect.deleteProperty removes an inherited export capability.",
  },
  "array-only-delete": {
    module: "../../test/fixtures/intended-deletion/array-only-delete.js",
    style: "array-only path delete",
    target: "canApprove",
    focusedPath: ["__proto__", "canApprove"],
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Only an array path can reach the prototype deletion.",
  },
  "throw-after-delete": {
    module: "../../test/fixtures/intended-deletion/throw-after-delete.js",
    style: "delete followed by an exception",
    target: "canExport",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "A deletion remains observable after the operation throws.",
  },
  "recursive-delete": {
    module: "../../test/fixtures/intended-deletion/recursive-delete.js",
    style: "recursive path traversal",
    target: "canShare",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "A recursive path walker deletes an inherited sharing flag.",
  },
  "proxy-delete": {
    module: "../../test/fixtures/intended-deletion/proxy-delete.js",
    style: "Proxy deleteProperty trap",
    target: "canPublish",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description:
      "A custom Proxy deleteProperty trap removes an inherited publish flag.",
  },
  "optional-delete": {
    module: "../../test/fixtures/intended-deletion/optional-delete.js",
    style: "optional-chain delete",
    target: "canAudit",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Optional property access deletes an inherited audit flag.",
  },
  "reduce-delete": {
    module: "../../test/fixtures/intended-deletion/reduce-delete.js",
    style: "reduce-based path traversal",
    target: "canEdit",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "A reduce-based path walker deletes an inherited edit flag.",
  },
};

// Use a fixed order so repeated runs assign the same execution index to each input.
export function focusedDeletionPaths(fixtureId) {
  const fixture = fixtures[fixtureId];
  if (!fixture) throw new Error(`Unknown controlled fixture: ${fixtureId}`);
  const { target } = fixture;
  if (fixtureId === "array-only-delete") {
    return [
      ["__proto__", target],
      ["alias", target],
      ["nested", "prototype", target],
      ["nested", "alias", target],
    ];
  }
  return [
    `__proto__.${target}`,
    ["__proto__", target],
    `alias.${target}`,
    ["alias", target],
  ];
}

// These controls exercise operations that leave the monitored prototype intact.
export const falsePositiveFixtures = {
  "safe-delete": {
    module: "../../test/fixtures/false-positive/safe-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "An own-property guard prevents prototype traversal.",
  },
  "restored-delete": {
    module: "../../test/fixtures/false-positive/restored-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "A transient deletion is restored before return.",
  },
  "copy-delete": {
    module: "../../test/fixtures/false-positive/copy-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Deleting from a copy leaves the prototype unchanged.",
  },
  "absent-delete": {
    module: "../../test/fixtures/false-positive/absent-delete.js",
    target: "missing",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description:
      "Deleting an already absent prototype property changes nothing.",
  },
  "own-property-delete": {
    module: "../../test/fixtures/false-positive/own-property-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "Deleting an own property leaves the prototype unchanged.",
  },
};

// The assignment comparison has its own positive control.
export const assignmentControl = {
  "assignment-positive": {
    module: "../../test/fixtures/control/assignment-positive.js",
    target: "probe",
    baselineDecision: "deny",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "A dynamic assignment is the Silent Spring positive control.",
  },
};
