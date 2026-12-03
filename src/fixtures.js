export const fixtures = {
  "security-delete": {
    module: "../test/fixtures/security-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "deny",
    focusedDeletion: true,
    description: "Deleting inherited canApprove denies an approval request.",
  },
  "no-impact-delete": {
    module: "../test/fixtures/no-impact-delete.js",
    target: "auditLabel",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: true,
    description:
      "Deleting inherited auditLabel leaves the role check unchanged.",
  },
  "safe-delete": {
    module: "../test/fixtures/safe-delete.js",
    target: "canApprove",
    baselineDecision: "allow",
    focusedDecision: "allow",
    focusedDeletion: false,
    description: "An own-property guard prevents prototype traversal.",
  },
  "assignment-positive": {
    module: "../test/fixtures/assignment-positive.js",
    target: "probe",
    baselineDecision: "deny",
    focusedDecision: "allow",
    focusedDeletion: false,
    description:
      "A dynamic assignment through the prototype is the addition control.",
  },
};
