
import { createServer } from "node:http";
import { handleHealthRoute } from "./routes/health.js";
import { createServer } from "node:http";
import { handleHealthRoute } from "./routes/health.js";
import { handleAuthRoutes } from "./routes/auth.js";

export function createApp() {
  return createServer((req, res) => {
    // Health Check
    if (handleHealthRoute(req, res)) {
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
