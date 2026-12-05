import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAccessGate } from "./access-gate.js";

function respond(response, status, body) {
  response.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(body);
}

function restrictedPage(allowed) {
  const content = allowed
    ? "<h1>Restricted page</h1><p>Demo-only restricted content is visible.</p>"
    : "<h1>Access denied</h1><p>The inherited block flag prevents access.</p>";
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>${allowed ? "Restricted page" : "Access denied"}</title></head>
  <body><main>${content}<p><a href="/">Back to demo</a></p></main></body>
</html>`;
}

export function createDemoServer() {
  const gate = createAccessGate();
  return createServer(async (request, response) => {
    let pathname;
    try {
      pathname = new URL(request.url, "http://localhost").pathname;
    } catch {
      respond(response, 400, "Invalid request URL.");
      return;
    }

    if (pathname === "/" && request.method === "GET") {
      try {
        const page = await readFile(
          new URL("./public/index.html", import.meta.url),
        );
        respond(response, 200, page);
      } catch (error) {
        respond(response, 500, `Could not load demo page: ${error.message}`);
      }
      return;
    }

    if (pathname === "/restricted" && request.method === "GET") {
      const allowed = gate.state().access === "allow";
      respond(response, allowed ? 200 : 403, restrictedPage(allowed));
      return;
    }

    if (
      (pathname === "/delete-prototype" || pathname === "/reset-prototype") &&
      request.method === "POST"
    ) {
      try {
        if (pathname === "/delete-prototype") gate.deleteBlock();
        else gate.reset();
        response.writeHead(303, { location: "/", "cache-control": "no-store" });
        response.end();
      } catch (error) {
        respond(response, 500, `Demo action failed: ${error.message}`);
      }
      return;
    }

    if (
      ["/", "/restricted", "/delete-prototype", "/reset-prototype"].includes(
        pathname,
      )
    ) {
      respond(response, 405, "Method not allowed.");
      return;
    }
    respond(response, 404, "Page not found.");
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
  const server = createDemoServer();
  server.on("error", (error) => {
    process.stderr.write(
      `Could not start the demo on port ${port}: ${error.message}. Set PORT to another local port.\n`,
    );
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1", () => {
    process.stdout.write(`Consequence demo: http://127.0.0.1:${port}\n`);
  });
}
