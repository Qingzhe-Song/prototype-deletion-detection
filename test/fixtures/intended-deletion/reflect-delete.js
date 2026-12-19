export function removePath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  return Reflect.deleteProperty(current, segments.at(-1));
}
// Use the same baseline export decision for both sides of the matched run.
export function createFixture() {
  const prototype = { canExport: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removePath(subject, path),
    decision: () => (subject.canExport ? "allow" : "deny"),
  };
}
