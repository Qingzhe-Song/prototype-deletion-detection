export function setPath(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  current[segments.at(-1)] = "allow";
}
// Give the positive control a fresh prototype and a separate policy observation.
export function createFixture() {
  const prototype = {};
  const subject = Object.create(prototype);
  return {
    prototype,
    apply: (path) => setPath(subject, path),
    decision: () => (subject.probe === "allow" ? "allow" : "deny"),
  };
}
