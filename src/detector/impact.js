import {
  assignmentControl,
  falsePositiveFixtures,
  fixtures,
  focusedDeletionPaths,
} from "../fixtures/catalog.js";
import { packageFixtures } from "../fixtures/lodash-catalog.js";

export function checkImpact(run, detection) {
  // Each catalog supplies the expected outcome for its fixture.
  const specification =
    fixtures[run.fixtureId] ??
    falsePositiveFixtures[run.fixtureId] ??
    assignmentControl[run.fixtureId] ??
    packageFixtures[run.fixtureId];
  if (!specification) throw new Error(`Unknown fixture: ${run.fixtureId}`);
  // Resolve the expected outcome using the fixture’s input format and case catalog.
  const segments = Array.isArray(run.path) ? run.path : run.path.split(".");
  const focused = fixtures[run.fixtureId]
    ? focusedDeletionPaths(run.fixtureId).some(
        (path) => JSON.stringify(path) === JSON.stringify(run.path),
      )
    : specification.focusedPath !== undefined
      ? JSON.stringify(run.path) === JSON.stringify(specification.focusedPath)
      : segments.length === 2 &&
        segments[0] === "__proto__" &&
        segments[1] === specification.target;
  const expectedDecision = focused
    ? specification.focusedDecision
    : specification.baselineDecision;
  const expectedDeletion = focused && specification.focusedDeletion;
  // Use the control process’s decision as the observed baseline.
  const baselineDecision = run.control.decision;
  const observedDecision = run.test.decision;
  const decisionChanged = baselineDecision !== observedDecision;
  return {
    expectedDeletion,
    observedDeletion: detection.changes.removed.includes(specification.target),
    expectedBaselineDecision: specification.baselineDecision,
    observedBaselineDecision: baselineDecision,
    expectedDecision,
    observedDecision,
    decisionChanged,
    // Attribute a security effect only when a removal accompanies a changed decision.
    securityEffect: detection.changes.removed.length > 0 && decisionChanged,
    expectationsMet:
      baselineDecision === specification.baselineDecision &&
      observedDecision === expectedDecision &&
      detection.changes.removed.includes(specification.target) ===
        expectedDeletion,
  };
}
