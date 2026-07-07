import {
  type Client,
  type EvaluationDetails,
  type JsonValue,
  OpenFeature,
} from "@openfeature/web-sdk";
import { afterAll, beforeAll, describe, it } from "vitest";
import { scenarios, type ScenarioId } from "../src/contract/scenarios.js";
import { appliesTo, type Scenario } from "../src/contract/types.js";
import {
  setUpUnleashWeb,
  unleashWebCapabilities,
  webKnownGaps,
  type WebTargetHandle,
} from "../src/targets/js-web-provider/index.js";
import { assertResult } from "./_conformance.js";

/**
 * The SAME contract, run against the web provider. The web paradigm is synchronous and uses
 * static context, so this is a separate runner from the server suite — but it consumes the
 * identical scenario catalogue, filtered to the rows the web paradigm supports (no localEval,
 * no perCallContext). Only Tier-1 (value/variant) is asserted; see `assertResult`.
 */

// web-sdk evaluates synchronously and takes NO per-call context (it's static).
function evaluateWeb(client: Client, s: Scenario): EvaluationDetails<JsonValue> {
  switch (s.type) {
    case "boolean":
      return client.getBooleanDetails(s.flagKey, s.default as boolean) as EvaluationDetails<JsonValue>;
    case "string":
      return client.getStringDetails(s.flagKey, s.default as string) as EvaluationDetails<JsonValue>;
    case "number":
      return client.getNumberDetails(s.flagKey, s.default as number) as EvaluationDetails<JsonValue>;
    case "object":
      return client.getObjectDetails(s.flagKey, s.default as JsonValue);
  }
}

describe("Provider conformance · 'unleash-web' (client paradigm)", () => {
  let client: Client;
  let handle: WebTargetHandle;

  beforeAll(async () => {
    handle = await setUpUnleashWeb();
    await OpenFeature.setProviderAndWait(handle.provider);
    client = OpenFeature.getClient();
  });

  afterAll(async () => {
    await OpenFeature.close();
    await handle.teardown();
  });

  const applicable = (scenarios as readonly Scenario[]).filter((s) =>
    appliesTo(s, unleashWebCapabilities),
  );

  for (const s of applicable) {
    const gap = webKnownGaps[s.id as ScenarioId];
    const runner = gap ? it.fails : it;

    runner(`${s.id} — ${s.description}${gap ? " [KNOWN GAP]" : ""}`, () => {
      const d = evaluateWeb(client, s);
      assertResult(d, s.expect, false); // web has no localEval → Tier 1 only
    });
  }
});
