export function comparePrototype(before, after) {
  const earlier = new Set(before);
  const later = new Set(after);
  return {
    removed: before.filter((property) => !later.has(property)),
    added: after.filter((property) => !earlier.has(property)),
  };
}

export function detectChange(run, check) {
  if (check !== "deletion" && check !== "addition") {
    throw new Error(`Unknown runtime check: ${check}`);
  }
  if (JSON.stringify(run.control.before) !== JSON.stringify(run.test.before)) {
    throw new Error(`Fixture ${run.fixtureId} had unequal starting prototypes`);
  }
  const changes = comparePrototype(run.test.before, run.test.after);
  const properties = check === "deletion" ? changes.removed : changes.added;
  return { check, properties, finding: properties.length > 0, changes };
}
