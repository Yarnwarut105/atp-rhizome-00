import { createServer } from "node:http";

import { handleHealthRoute } from "./routes/health.js";
import { handleAuthRoutes } from "./routes/auth.js";
import { handleInstallationRoutes } from "./routes/installation.js";
import { handleRepositoryRoutes } from "./routes/repositories.js";

export function createApp() {
  return createServer((req, res) => {
    if (handleHealthRoute(req, res)) return;
    if (handleAuthRoutes(req, res)) return;
    if (handleInstallationRoutes(req, res)) return;
    if (handleRepositoryRoutes(req, res)) return;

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
