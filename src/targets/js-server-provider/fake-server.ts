import { readFileSync } from "node:fs";
import http from "node:http";

/**
 * A fake Unleash Client API: serves the flag fixtures over loopback so a server provider
 * runs its real fetch/parse/evaluate path with no server, no token, no network.
 *
 * The default fixture is read at call time via a URL relative to this module (rather than
 * `import ... with { type: "json" }`) so the package builds with plain `tsc` and resolves both
 * in-repo and when installed as a dependency (`dist/` and `fixtures/` are siblings under root).
 */
function defaultFeatures(): unknown {
  const url = new URL("../../../fixtures/unleash-features.json", import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

export interface FakeUnleash {
  url: string;
  token: string;
  close: () => Promise<void>;
}

export async function startFakeUnleash(
  features: unknown = defaultFeatures(),
): Promise<FakeUnleash> {
  const server = http.createServer((req, res) => {
    req.on("data", () => {});
    req.on("end", () => {
      const { method = "GET", url = "" } = req;

      if (method === "GET" && url.startsWith("/api/client/features")) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(features));
        return;
      }

      // The SDK registers and posts metrics; accept and ignore.
      if (
        method === "POST" &&
        (url.startsWith("/api/client/register") || url.startsWith("/api/client/metrics"))
      ) {
        res.writeHead(202);
        res.end();
        return;
      }

      res.writeHead(404);
      res.end();
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;

  return {
    url: `http://127.0.0.1:${port}/api`,
    token: "verifier-not-a-real-token",
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
