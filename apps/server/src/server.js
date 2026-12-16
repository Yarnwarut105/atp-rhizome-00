
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export function createApp() {
  return createServer((req, res) => {
    const url = new URL(
      req.url ?? "/",
      "http://localhost"
    );

    // Health Check
    if (
      req.method === "GET" &&
      url.pathname === "/api/health"
    ) {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8"
      });

      res.end(JSON.stringify({
        status: "ok",
        service: "atp-rhizome-api"
      }));

      return;
    }

    // Unknown Route
    res.writeHead(404, {
      "Content-Type": "application/json; charset=utf-8"
    });

    res.end(JSON.stringify({
      error: {
        code: "NOT_FOUND",
        message: "Route not found"
      }
    }));
  });
}

// Start server only when executed directly
const isMain =
  process.argv[1] &&
  import.meta.url ===
    pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const port = Number(process.env.PORT ?? 3000);

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("Invalid PORT configuration");
  }

  const server = createApp();

  server.listen(port, "0.0.0.0", () => {
    console.log(`ATP Rhizome API running on port ${port}`);
  });
}
