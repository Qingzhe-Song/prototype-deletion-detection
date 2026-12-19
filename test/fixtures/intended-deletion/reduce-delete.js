export function removeReducedPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  const current = segments
    .slice(0, -1)
    .reduce((value, segment) => value[segment], object);
  return delete current[segments.at(-1)];
}
// Measure the fresh prototype and report the subject’s editing decision.
export function createFixture() {
  const prototype = { canEdit: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeReducedPath(subject, path),
    decision: () => (subject.canEdit ? "allow" : "deny"),
  };
}
