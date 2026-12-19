export function removeRecursively(object, segments) {
  if (segments.length === 1) return delete object[segments[0]];
  return removeRecursively(object[segments[0]], segments.slice(1));
}
// Use a fresh sharing flag for each control and treated process.
export function createFixture() {
  const prototype = { canShare: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) =>
      removeRecursively(subject, Array.isArray(path) ? path : path.split(".")),
    decision: () => (subject.canShare ? "allow" : "deny"),
  };
}
