export function operationLine(source, kind) {
  // These fixtures use text markers so analysis can report their source line.
  const lines = source.split("\n");
  const first =
    kind === "lodash"
      ? lines.findIndex((line) => line.includes("function baseUnset("))
      : 0;
  const marker =
    kind === "assignment"
      ? /current\[segments\.at\(-1\)\]\s*=/
      : /\bdelete\b|Reflect\.deleteProperty\(/;
  // Bound the library lookup to the expected function body.
  const nextFunction =
    kind === "lodash"
      ? lines.findIndex(
          (line, index) => index > first && /^ {4}function \w+\(/.test(line),
        )
      : -1;
  const relative = lines
    .slice(first, nextFunction < 0 ? undefined : nextFunction)
    .findIndex((line) => marker.test(line));
  if (first < 0 || relative < 0)
    throw new Error(`Could not locate ${kind} operation in analyzed source`);
  // Convert the zero-based offset to the one-based line used by SARIF.
  return first + relative + 1;
}
