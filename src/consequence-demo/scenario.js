import { createRequire } from "node:module";
import { detectChange } from "../detector/detection.js";

const require = createRequire(import.meta.url);
const ATTACK_PATH = "__proto__.blocked";
const CASES = [
  { id: "vulnerable", packageAlias: "lodash-41721" },
  { id: "patched", packageAlias: "lodash-4181" },
];

function createPolicy() {
  const prototype = { blocked: true };
  const request = Object.create(prototype);
  return { prototype, request };
}

function accessDecision(request) {
  return request.blocked ? "deny" : "allow";
}

function runCase({ id, packageAlias }) {
  const lodash = require(packageAlias);
  const control = createPolicy();
  const treated = createPolicy();
  const controlBefore = Object.getOwnPropertyNames(control.prototype);
  const treatedBefore = Object.getOwnPropertyNames(treated.prototype);
  const before = {
    blockedPresent: Object.hasOwn(control.prototype, "blocked"),
    access: accessDecision(control.request),
  };

  const operationResult = lodash.unset(treated.request, ATTACK_PATH);
  const treatedAfter = Object.getOwnPropertyNames(treated.prototype);
  const detection = detectChange(
    {
      fixtureId: `consequence-demo-${id}`,
      control: { before: controlBefore },
      test: { before: treatedBefore, after: treatedAfter },
    },
    "deletion",
  );

  return {
    id,
    lodashVersion: lodash.VERSION,
    path: ATTACK_PATH,
    before,
    after: {
      blockedPresent: Object.hasOwn(treated.prototype, "blocked"),
      access: accessDecision(treated.request),
    },
    operationResult,
    detector: {
      finding: detection.finding,
      removedProperties: detection.properties,
    },
  };
}

export function runComparison() {
  return {
    scenario:
      "A document request inherits a block flag from a test-owned prototype.",
    policy: "If request.blocked is true, deny access; otherwise allow it.",
    cases: CASES.map(runCase),
  };
}
