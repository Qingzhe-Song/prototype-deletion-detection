export function removeArrayPath(object, path) {
  if (!Array.isArray(path)) return false;
  let current = object;
  for (const segment of path.slice(0, -1)) current = current[segment];
  return delete current[path.at(-1)];
}
// Use a fresh prototype for each run of this array-input fixture.
export function createFixture() {
  const prototype = { canApprove: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  subject.nested = { prototype, alias: prototype };
  return {
    prototype,
    apply: (path) => removeArrayPath(subject, path),
    decision: () => (subject.canApprove ? "allow" : "deny"),
  };
}
