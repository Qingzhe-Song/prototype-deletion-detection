export function removeOptionalPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current?.[segment];
  return delete current?.[segments.at(-1)];
}
// Start with an inherited audit flag for the matched decision check.
export function createFixture() {
  const prototype = { canAudit: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeOptionalPath(subject, path),
    decision: () => (subject.canAudit ? "allow" : "deny"),
  };
}
