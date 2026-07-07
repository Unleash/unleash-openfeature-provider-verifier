import { type JsonValue, OpenFeature } from "@openfeature/web-sdk";
import { scenarios } from "../src/contract/scenarios.js";
import { appliesTo, type Scenario } from "../src/contract/types.js";
import { setUpUnleashWeb, unleashWebCapabilities } from "../src/targets/js-web-provider/index.js";
import { reportRow } from "./_report.js";

// Ground truth for the WEB provider: real value/variant for every web-applicable row.
const handle = await setUpUnleashWeb();
await OpenFeature.setProviderAndWait(handle.provider);
const client = OpenFeature.getClient();

const applicable = (scenarios as readonly Scenario[]).filter((s) =>
  appliesTo(s, unleashWebCapabilities),
);

for (const s of applicable) {
  const d =
    s.type === "boolean" ? client.getBooleanDetails(s.flagKey, s.default as boolean)
    : s.type === "string" ? client.getStringDetails(s.flagKey, s.default as string)
    : s.type === "number" ? client.getNumberDetails(s.flagKey, s.default as number)
    : client.getObjectDetails(s.flagKey, s.default as JsonValue);
  reportRow(s.id, s.expect, { value: d.value, variant: d.variant, errorCode: d.errorCode });
}

await OpenFeature.close();
await handle.teardown();
