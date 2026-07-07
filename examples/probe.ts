import { OpenFeature } from "@openfeature/server-sdk";
import { scenarios } from "../src/contract/scenarios.js";
import { evaluate } from "../src/runner/runScenario.js";
import { jsServerProviderTarget } from "../src/targets/js-server-provider/index.js";
import { reportRow } from "./_report.js";

// Print what the Node server provider actually returns for every scenario, next to what the
// contract expects. Ground truth — the fastest way to diagnose a failure or write a known gap.
const handle = await jsServerProviderTarget.setUp();
await OpenFeature.setProviderAndWait(handle.provider);
const client = OpenFeature.getClient();

for (const s of scenarios) {
  const d = await evaluate(client, s);
  reportRow(s.id, s.expect, {
    value: d.value,
    variant: d.variant,
    errorCode: d.errorCode,
    reason: d.reason,
  });
}

await OpenFeature.close();
await handle.teardown();
