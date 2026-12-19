export function removeMissingPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  return delete current[segments.at(-1)];
}
// Seed an unrelated property so the snapshot can verify it survives.
export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => removeMissingPath(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
