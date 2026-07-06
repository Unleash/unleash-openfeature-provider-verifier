import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { scenarios } from "../src/contract/scenarios.js";
import { toFrontendToggles } from "../src/targets/js-web-provider/toggles.js";

/**
 * Emit the standalone SPECIFICATION bundle into `spec/`.
 *
 * `spec/` is a pure-data, language-neutral artifact: an `index.json` entry point + the contract + fixtures. 
 * It is the single thing every provider (of any language) depends on — extract it to its own repo with
 * `git subtree split --prefix=spec` and consume it as a pinned submodule or a release tarball.
 *
 * Source of truth = `src/contract/scenarios.ts` (typed). Run: `npm run contract:export`.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = resolve(root, "spec");
const specFixtures = resolve(spec, "fixtures");
mkdirSync(specFixtures, { recursive: true });

const SPEC_VERSION = "1.0.0";

// 1. The contract (scenario catalogue + capability legend + assertion tiers).
const contract = {
  specificationVersion: SPEC_VERSION,
  description:
    "End-result OpenFeature behaviour a correct Unleash provider must show. One contract, every paradigm.",
  capabilities: {
    localEval:
      "Provider evaluates flags itself and OWNS error semantics (TYPE_MISMATCH, PARSE_ERROR). Server providers.",
    perCallContext:
      "Provider takes dynamic evaluation context on every call. Server providers. (Web providers use static context.)",
  },
  assertions: {
    tier1: "value, variant — asserted for EVERY provider",
    tier2: "errorCode — asserted ONLY for targets with the `localEval` capability",
    notAsserted:
      "happy-path reason (providers emit UNKNOWN); init; events; IO/retry/backup (SDK concerns)",
  },
  scenarios,
};
const contractJson = JSON.stringify(contract, null, 2) + "\n";
writeFileSync(resolve(spec, "contract.json"), contractJson);

// 2. Fixtures: the Client-API config (copied from the source) + the derived Frontend-API toggles.
copyFileSync(resolve(root, "fixtures/unleash-features.json"), resolve(specFixtures, "unleash-features.json"));
writeFileSync(
  resolve(specFixtures, "frontend-toggles.json"),
  JSON.stringify({ toggles: toFrontendToggles() }, null, 2) + "\n",
);

// 3. index.json — the entry point a consumer reads FIRST to discover the bundle.
const index = {
  specificationVersion: SPEC_VERSION,
  contract: "contract.json",
  fixtures: {
    clientFeatures: "fixtures/unleash-features.json", // server providers (raw config, local eval)
    frontendToggles: "fixtures/frontend-toggles.json", // web providers (pre-evaluated toggles)
  },
  sha256: createHash("sha256").update(contractJson).digest("hex"),
};
writeFileSync(resolve(spec, "index.json"), JSON.stringify(index, null, 2) + "\n");

console.log(`spec/index.json          v${SPEC_VERSION}  sha256:${index.sha256.slice(0, 12)}`);
console.log(`spec/contract.json       ${scenarios.length} scenarios`);
console.log(`spec/fixtures/*.json     client-features + frontend-toggles`);
