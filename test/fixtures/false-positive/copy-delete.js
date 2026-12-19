export function removeFromCopy(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  const copy = { ...current };
  return delete copy[segments.at(-1)];
}
// Observe the original prototype after the operation works on a copy.
export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => removeFromCopy(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
