import { createRequire } from "node:module";
import { packageFixtures } from "../package-fixtures.js";

const require = createRequire(import.meta.url);

export function createFixture(fixtureId) {
  const specification = packageFixtures[fixtureId];
  if (!specification) throw new Error(`Unknown Lodash fixture: ${fixtureId}`);
  const lodash = require(specification.packageAlias);
  if (specification.functionName === "omit") {
    const prototype = Object.prototype;
    Object.defineProperty(prototype, specification.target, {
      value: true,
      configurable: true,
      writable: true,
    });
    const subject = {};
    return {
      prototype,
      apply: (path) => lodash.omit(subject, path),
      decision: () => (subject[specification.target] ? "allow" : "deny"),
    };
  }
  const prototype = { canApprove: true };
  const subject = Object.assign(Object.create(prototype), { local: true });
  return {
    prototype,
    apply: (path) => lodash.unset(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
