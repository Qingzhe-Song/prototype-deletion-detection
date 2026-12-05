const button = document.querySelector("#run-button");
const status = document.querySelector("#status");

function updateCase(result) {
  const card = document.querySelector(`[data-case="${result.id}"]`);
  const field = (name) => card.querySelector(`[data-field="${name}"]`);
  const before = result.before.access.toUpperCase();
  const after = result.after.access.toUpperCase();

  field("version").textContent = result.lodashVersion;
  field("before").textContent = `${before} · blocked exists`;
  field("after").textContent =
    `${after} · blocked ${result.after.blockedPresent ? "exists" : "removed"}`;
  field("detector").textContent = result.detector.finding
    ? `Found removal: ${result.detector.removedProperties.join(", ")}`
    : "No prototype property removed";
  field("explanation").textContent = result.detector.finding
    ? "The inherited block flag disappeared, and the same access rule now allows the request."
    : "The block flag remained, so the same access rule still denies the request.";
  card.dataset.result = result.detector.finding ? "removal" : "preserved";
}

button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Running both versions on fresh policy objects…";
  try {
    const response = await fetch("/api/comparison", { cache: "no-store" });
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const comparison = await response.json();
    for (const result of comparison.cases) updateCase(result);
    status.textContent =
      "Comparison complete. Each result used a fresh, test-owned prototype.";
  } catch (error) {
    status.textContent = `Could not run comparison: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
