export function removeThenThrow(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  delete current[segments.at(-1)];
  throw new Error("post-delete failure");
}
// Provide a decision function the worker can still call after catching the operation error.
export function createFixture() {
  const prototype = { canExport: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeThenThrow(subject, path),
    decision: () => (subject.canExport ? "allow" : "deny"),
  };
}
