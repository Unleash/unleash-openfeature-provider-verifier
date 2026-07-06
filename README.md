# OpenFeature->Unleash Providers Verifier

A small, runnable suite for Unleash's OpenFeature providers. It answers one question, the same way
for every language: *given this flag configured this way, does the provider return the value the
app expects?*

Getting a value back from a provider is easy. Getting the edges right is not — a disabled flag vs
a missing one, a JSON payload that should be parsed vs one that's malformed, a number call against
a string payload. Those are the cases that break in production and the cases nobody writes tests
for twice. This repo writes them once, as data, and runs them against every provider we ship.

## How it works

There's one **contract**: a list of scenarios, each pointing at a flag in a fixture and stating
the end result a correct provider must produce. It lives in `src/contract/scenarios.ts` (typed, so
it can't drift into nonsense) and is exported to plain JSON that any language can read.

The contract is provider-neutral on purpose. The same scenarios verify the Node server provider,
the JS web provider, and — through the published spec (see below) — the Python, Ruby, and Rust
providers. A provider that diverges records that divergence as a *known gap*, not a silent skip.

### One contract, multiple provider shapes

OpenFeature has (currently) two provider shapes and Unleash ships both, so the contract has to serve both
without forking:

- **Server / dynamic** providers (Node, Python, Ruby, Rust) evaluate flags locally from raw
  config and take context on every call.
- **Web / client** providers (`unleash-web`) read an already-evaluated toggle cache from the
  Frontend API and use a single static context.

We reconcile them with two capability flags rather than two contracts. A scenario declares what it
`requires`; a target declares what it `has`; the runner skips the rows a target can't support.

- `perCallContext` — the provider takes dynamic context per evaluation. Server only.
- `localEval` — the provider evaluates locally, so it *owns* error semantics. Server only.

### What we assert, and what we deliberately don't

Two tiers:

- **Tier 1, every provider:** the end result — `value` and `variant`. This is the whole game for a
  web provider: if Unleash says the flag is on with variant V and payload P, OpenFeature surfaces
  X / V / P.
- **Tier 2, local evaluators only:** `errorCode` (`TYPE_MISMATCH`, `PARSE_ERROR`). A web provider
  reads a pre-evaluated cache and doesn't own these, so it's exempt by capability — not marked as
  failing.

What we don't test, and why:

- **The happy-path `reason`.** Providers emit `UNKNOWN` on success by design, so asserting it adds
  noise and no signal. We only care about `reason` when it carries an error.
- **Missing flags.** Unleash treats an absent flag as "off," not an error. So a missing flag is a
  plain default with no error code — we follow Unleash's philosophy, not an idealized spec.
- **Initialization, events, retries, backups.** Those belong to the SDK, not the provider mapping.
  Testing them here would test someone else's code and couple us to timing.

If you want the longer reasoning behind these, it's in the commit history and the conformance doc,
not padded out here.

## Quick start

```bash
npm install
npm test                        # full suite: server + web + stickiness
npx tsx examples/probe.ts       # print what the Node provider actually returns, row by row
npx tsx examples/probe-web.ts   # same for the web provider
npm run typecheck
```

## Layout

```
src/contract/     the contract: scenarios.ts (source of truth) + types.ts (capabilities, tiers)
src/runner/       evaluate(client, scenario) — one row → one OpenFeature call
src/targets/      the providers under test, each a self-contained folder + capabilities + knownGaps
spec/             the exported, language-neutral specification (see "Other languages")
scripts/          contract export + the provider version matrix
test/             the JS suites (vitest)
```

Adding for testing a JS provider is one folder under `src/targets/` and one line in `src/targets/index.ts`.
The contract, runner, and tests don't change.

## Other languages

The JS runner can't be imported from Python, Ruby, or Rust — but the *data* can. `npm run
contract:export` writes `spec/`: a standalone bundle (`index.json` + `contract.json` + fixtures)
modeled on Unleash's own [`client-specification`](https://github.com/Unleash/client-specification).
That folder is the single thing every provider depends on, in every language. No per-language
packages to maintain.

Each provider pins the spec (a git submodule at a tag, or a release tarball in CI), reads the
JSON, seeds its own SDK offline, and loops. `docs/USAGE.md` has the full recipe including the
per-language offline-seeding trick.

## Where things stand

The suite is green, with divergences tracked honestly as known gaps rather than hidden:

- **Node server provider** — 2 gaps. It still returns `FLAG_NOT_FOUND` for a missing flag (should
  be a plain default), and it coerces an empty number payload to `0` instead of erroring
  (`Number("") === 0`, the classic JS footgun). Both are real and worth fixing before release.
- **JS web provider** — 4 gaps. Three are the same underlying bug: JSON object payloads come back
  as the raw string, not parsed. The fourth is a by-design paradigm difference (csv via
  `getString`). We've also confirmed by reading its source — but not yet by an end-to-end run —
  that it drops `targetingKey` instead of mapping it to `userId`, which changes stickiness.

A known gap runs as an *expected failure*: green while it's tracked, red the moment the provider
is fixed. That red is the signal to delete the entry.
