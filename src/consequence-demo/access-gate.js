import { createRequire } from "node:module";
import { comparePrototype } from "../detector/detection.js";

const require = createRequire(import.meta.url);
const lodash = require("lodash-41721");
const ATTACK_PATH = "__proto__.blocked";

export function createAccessGate() {
  const prototype = { blocked: true };
  const request = Object.create(prototype);
  let lastDeletion = null;

  function state() {
    const blockedPresent = Object.hasOwn(prototype, "blocked");
    const access = request.blocked ? "deny" : "allow";
    return {
      lodashVersion: lodash.VERSION,
      attackPath: ATTACK_PATH,
      blockedPresent,
      access,
      pageStatus: access === "deny" ? 403 : 200,
      lastDeletion,
    };
  }

  function deleteBlock() {
    const before = Object.getOwnPropertyNames(prototype);
    const operationResult = lodash.unset(request, ATTACK_PATH);
    const after = Object.getOwnPropertyNames(prototype);
    const changes = comparePrototype(before, after);
    lastDeletion = {
      finding: changes.removed.includes("blocked"),
      removedProperties: changes.removed,
      operationResult,
    };
    return state();
  }

  function reset() {
    prototype.blocked = true;
    lastDeletion = null;
    return state();
  }

  return { state, deleteBlock, reset };
}

export function runDemoSequence() {
  const gate = createAccessGate();
  const before = gate.state();
  const afterDeletion = gate.deleteBlock();
  const afterReset = gate.reset();
  return { before, afterDeletion, afterReset };
}
