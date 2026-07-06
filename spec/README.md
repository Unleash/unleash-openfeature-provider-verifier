# Unleash OpenFeature Specification

Language-neutral conformance data for **Unleash → OpenFeature** providers. Every provider (Node,
Python, Ruby, Rust, and any future one) verifies itself against **this one artifact**.

Pure data. No code, no language packages, one dependency for everyone.

## Layout

| File | What |
|---|---|
| `index.json` | **entry point** — read this first; it points at everything + carries the version + checksum |
| `contract.json` | the scenario catalogue + capability legend + assertion tiers |
| `fixtures/unleash-features.json` | Client-API config for **server** providers (raw config, evaluated locally) |
| `fixtures/frontend-toggles.json` | Frontend-API toggles for **web** providers (pre-evaluated) |

## How a provider consumes it (any language)

1. Read `index.json`, then load `contract.json` and the fixture your paradigm needs.
2. Declare your target's `capabilities` (`localEval`, `perCallContext`) and your `knownGaps`.
3. Seed your Unleash SDK **offline** from the fixture (inject a bootstrapped client, or point a
   local fake backend at it), then wire your OpenFeature provider.
4. For each scenario your capabilities allow (`requires` ⊆ capabilities): call the typed
   OpenFeature method with `default` (+ `context`), then assert:
   - `value` and `variant` (if present) — **every** provider (Tier 1);
   - `errorCode` — **only** if you declared `localEval` (Tier 2);
   - do **not** assert the happy-path `reason` (providers emit `UNKNOWN`).

Run `knownGaps` rows as *expected failures* — green while tracked, red the moment the provider is
fixed (that red is the signal to delete the entry).

## Scenario shape

```json
{
  "id": "variant-json-object",
  "description": "JSON-payload variant resolves to a parsed object",
  "flagKey": "demo.checkout-config",
  "type": "object",
  "default": {},
  "context": { "targetingKey": "user-42" },
  "requires": [],
  "expect": { "value": { "maxItems": 50, "express": true }, "variant": "rollout" }
}
```

`requires` lists the capabilities a target must have for the row to apply (omitted = universal).
`expect` carries the end result: `value`, optional `variant`, optional `errorCode`.

## Getting it into your repo

Pin a released version — **not** a moving branch — so conformance is reproducible.

**Git submodule**:

```bash
git submodule add -b v1.0.0 <spec-repo-url> spec
git -C spec checkout v1.0.0
```

**Or fetch a release tarball in CI** (nothing vendored in the repo):

```bash
curl -sSL <spec-repo-url>/archive/refs/tags/v1.0.0.tar.gz | tar xz --strip-components=1 -C spec
```

Either way it's a **test-only** dependency — it is never part of your shipped gem/wheel/crate/package.

## Versioning

Semver on `specificationVersion` (and the git tag): additive scenarios = **minor**, changed or
removed expectations = **major**. `index.json.sha256` lets a consumer detect drift.
