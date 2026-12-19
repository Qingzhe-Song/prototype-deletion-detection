export function removeThroughProxy(object, path) {
  const segments = Array.isArray(path) ? path : path.split(".");
  let current = object;
  for (const segment of segments.slice(0, -1)) current = current[segment];
  const proxy = new Proxy(current, {
    deleteProperty(target, key) {
      return Reflect.deleteProperty(target, key);
    },
  });
  return delete proxy[segments.at(-1)];
}
// Hand the worker the original prototype to measure its final state.
export function createFixture() {
  const prototype = { canPublish: true };
  const subject = Object.create(prototype);
  subject.alias = prototype;
  return {
    prototype,
    apply: (path) => removeThroughProxy(subject, path),
    decision: () => (subject.canPublish ? "allow" : "deny"),
  };
}
