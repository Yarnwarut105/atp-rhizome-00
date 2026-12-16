
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { createApp } from "./app.js";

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
