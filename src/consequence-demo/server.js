import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createAccessGate } from "./access-gate.js";

const assets = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }],
]);

function respond(response, status, type, body) {
  response.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(body);
}

function restrictedPage(allowed) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${allowed ? "Restricted document" : "Access denied"}</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body class="document-page">
    <main class="document-card ${allowed ? "document-open" : "document-locked"}">
      <p class="eyebrow">Protected page · HTTP ${allowed ? "200" : "403"}</p>
      <h1>${allowed ? "Internal document unlocked" : "Access denied"}</h1>
      <p>${allowed ? "This demo-only document is now visible because the inherited block flag was deleted." : "The inherited block flag is present, so this page cannot be viewed."}</p>
      ${allowed ? '<div class="document-content"><strong>Demo-only document</strong><p>Prototype deletion changed the app\'s access decision.</p></div>' : ""}
      <a href="/">Back to the demo</a>
    </main>
  </body>
</html>`;
}

export function createDemoServer() {
  const gate = createAccessGate();
  return createServer(async (request, response) => {
    let pathname;
    try {
      pathname = new URL(request.url, "http://localhost").pathname;
    } catch {
      respond(
        response,
        400,
        "text/plain; charset=utf-8",
        "Invalid request URL.",
      );
      return;
    }
    if (pathname === "/restricted" && request.method === "GET") {
      const current = gate.state();
      respond(
        response,
        current.pageStatus,
        "text/html; charset=utf-8",
        restrictedPage(current.access === "allow"),
      );
      return;
    }

    if (pathname === "/api/state" && request.method === "GET") {
      respond(
        response,
        200,
        "application/json; charset=utf-8",
        JSON.stringify(gate.state()),
      );
      return;
    }

    if (
      (pathname === "/api/delete-block" || pathname === "/api/reset") &&
      request.method === "POST"
    ) {
      try {
        const current =
          pathname === "/api/delete-block" ? gate.deleteBlock() : gate.reset();
        respond(
          response,
          200,
          "application/json; charset=utf-8",
          JSON.stringify(current),
        );
      } catch (error) {
        respond(
          response,
          500,
          "text/plain; charset=utf-8",
          `Demo failed: ${error.message}`,
        );
      }
      return;
    }

    const asset = assets.get(pathname);
    if (
      !asset &&
      ![
        "/restricted",
        "/api/state",
        "/api/delete-block",
        "/api/reset",
      ].includes(pathname)
    ) {
      respond(response, 404, "text/plain; charset=utf-8", "Page not found.");
      return;
    }
    if (request.method !== "GET" || !asset) {
      respond(
        response,
        405,
        "text/plain; charset=utf-8",
        "Method not allowed.",
      );
      return;
    }
    try {
      const body = await readFile(
        new URL(`./public/${asset.file}`, import.meta.url),
      );
      respond(response, 200, asset.type, body);
    } catch (error) {
      respond(
        response,
        500,
        "text/plain; charset=utf-8",
        `Could not load demo page: ${error.message}`,
      );
    }
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }
  createDemoServer().listen(port, "127.0.0.1", () => {
    process.stdout.write(`Consequence demo: http://127.0.0.1:${port}\n`);
  });
}
