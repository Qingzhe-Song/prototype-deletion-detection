import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { runComparison } from "./scenario.js";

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

export function createDemoServer() {
  return createServer(async (request, response) => {
    if (request.method !== "GET") {
      respond(
        response,
        405,
        "text/plain; charset=utf-8",
        "Only GET is supported.",
      );
      return;
    }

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
    if (pathname === "/api/comparison") {
      try {
        respond(
          response,
          200,
          "application/json; charset=utf-8",
          JSON.stringify(runComparison()),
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
    if (!asset) {
      respond(response, 404, "text/plain; charset=utf-8", "Page not found.");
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
