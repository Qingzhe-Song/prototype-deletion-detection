export function removeExistingPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  if (!Object.hasOwn(current, segments.at(-1))) return false;
  return delete current[segments.at(-1)];
}
// Start with a blocked decision in the control process.
export function createFixture() {
  const prototype = { blocked: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeExistingPath(subject, path),
    decision: () => (subject.blocked ? "deny" : "allow"),
  };
}
