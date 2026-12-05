const deleteButton = document.querySelector("#delete-button");
const resetButton = document.querySelector("#reset-button");
const status = document.querySelector("#status");
const frame = document.querySelector("#protected-page");
let refreshCount = 0;
let lastState = null;

function showState(state) {
  lastState = state;
  document.body.dataset.access = state.access;
  document.querySelector("#route-status").textContent =
    state.access === "allow" ? "The page is accessible" : "The page is blocked";
  document.querySelector("#http-status").textContent =
    `HTTP ${state.pageStatus}`;
  document.querySelector("#prototype-status").textContent = state.blockedPresent
    ? "The prototype still owns blocked: true."
    : "The blocked property was removed from the prototype.";
  document.querySelector("#detector-status").textContent = state.lastDeletion
    ? state.lastDeletion.finding
      ? `Found removal: ${state.lastDeletion.removedProperties.join(", ")}`
      : "No prototype property was removed."
    : "No deletion attempted yet.";
  deleteButton.disabled = !state.blockedPresent;
  frame.src = `/restricted?refresh=${++refreshCount}`;
}

async function requestState(path, method = "GET") {
  const response = await fetch(path, { method, cache: "no-store" });
  if (!response.ok) throw new Error(`Server returned ${response.status}`);
  return response.json();
}

async function act(path, message) {
  deleteButton.disabled = true;
  resetButton.disabled = true;
  status.textContent = "Updating the access gate…";
  try {
    showState(await requestState(path, "POST"));
    status.textContent = message;
  } catch (error) {
    status.textContent = `Could not update the app: ${error.message}`;
  } finally {
    deleteButton.disabled = !lastState?.blockedPresent;
    resetButton.disabled = false;
  }
}

deleteButton.addEventListener("click", () => {
  act(
    "/api/delete-block",
    "The prototype block flag was deleted. The protected page is now accessible.",
  );
});

resetButton.addEventListener("click", () => {
  act(
    "/api/reset",
    "The block flag is restored. The protected page is denied again.",
  );
});

try {
  showState(await requestState("/api/state"));
  status.textContent =
    "First, open the protected page. Then delete the block flag.";
} catch (error) {
  status.textContent = `Could not load the app: ${error.message}`;
}
