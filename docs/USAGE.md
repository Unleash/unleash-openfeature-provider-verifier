# Using the verifier

Two audiences: people hacking on this repo (the JS providers), and people who maintain an
Unleash OpenFeature provider in another language and want to run the same contract against it.

## Running it here (JS)

```bash
npm test                 # server + web + stickiness
npm run verify:server    # just the Node server provider (+ the reference provider)
npm run verify:web       # just the web provider
```

The probes are the fastest way to see what a provider actually does — they print expected vs
returned for every scenario, which is how you diagnose a failure or write a new known gap:

```bash
npx tsx examples/probe.ts        # Node server provider
npx tsx examples/probe-web.ts    # web provider
```

### Checking a specific provider version

The provider under test comes from the environment, so "which version" is just "which version is
installed." The web provider is on npm, so you can sweep its published versions:

```bash
npm run verify:version @openfeature/unleash-web-provider 0.1.0
npm run verify:matrix                 # every published version → a pass/gap table
```

A version that turns the suite red is the interesting one: either a regression, or a known gap got
fixed and its expected-failure flipped.

The Node provider isn't on npm yet — it's a local `file:` build — so its version is whatever you've built next door.

## Verifying a provider in its own repo (any language)

The contract is published as a standalone, pure-data spec (see [Design → Other languages](../README.md#other-languages)).
Your provider repo depends on that spec and runs a small native test. The whole thing is maybe ~40
lines and it's the only provider-specific code you write.

One exception: the Node provider is JavaScript, so instead of reading the spec and rebuilding the
plumbing it just imports this repo's runner and fake backend (`evaluate`, `startFakeUnleash`, the
`scenarios`) and passes in its own provider. Its `test/openfeature-conformance.test.ts` is the
reference for that. Everyone else reads the spec JSON and writes their own loop, because they
can't import JavaScript. ;)

### 1. Depend on the spec

Pin a released tag — never a moving branch — so a green run today stays green tomorrow.

```bash
git submodule add -b v1.0.0 <spec-repo-url> spec        # or fetch the release tarball in CI
```

### 2. Read it and loop

Read `spec/index.json`, then `spec/contract.json` and the fixture your paradigm needs. For each
scenario whose `requires` your capabilities satisfy: call the typed OpenFeature method with the
scenario's `default` (and `context`), then check `value`, `variant` if present, and — only if you
declared `localEval` — `errorCode`. Don't assert the happy-path `reason`. Run your known gaps as
expected failures.

That's it. The pattern is identical in pytest, RSpec, `cargo test`, or vitest; only the syntax and
the SDK wiring change.

### 3. Seed your SDK offline — the part worth knowing

You don't need a running Unleash server, and you shouldn't spin one up. Every Unleash SDK can be
fed flags directly, and how you do it depends on your provider's constructor:

- **If your provider takes an injected client** (Python, Ruby, Rust all do), build the client
  seeded from `spec/fixtures/unleash-features.json` and hand it over. No HTTP at all. In Python
  that's a bootstrapped cache passed to `UnleashClient`; in Rust it's the cleanest of all, because
  the provider is generic over a `UnleashClient` trait — implement that trait over the fixture and
  you're done.
- **If your provider only takes config and builds its own client** (the Node provider), point it at
  a tiny local server that serves the fixture. This repo ships one (`startFakeUnleash`) for exactly
  that; the two endpoint shapes are below if you need to reproduce it.

Both paths produce the same in-memory flag state. Pick based on what the constructor gives you, not
preference.

### The two fake backends

For providers that need a URL rather than an injected client:

**Server providers — fake Client API.** Serve `unleash-features.json` and accept the housekeeping
calls:

| Method | Path | Response |
|---|---|---|
| GET | `/api/client/features` | `200` + `unleash-features.json` |
| POST | `/api/client/register`, `/api/client/metrics` | `202` |

**Web providers — fake Frontend API.** Serve the pre-evaluated toggles:

| Method | Path | Response |
|---|---|---|
| GET | `/api/frontend` | `200` + `frontend-toggles.json` (`{ "toggles": [...] }`) |

The Frontend fixture is derived from the same flags — a real Frontend API resolves each flag's
single active variant server-side, and since the fixtures use 100%-weight variants that resolution
is deterministic. Consumers should read `frontend-toggles.json`, not re-derive it.

## Cutting a new spec version

The source of truth is `src/contract/scenarios.ts`. Everything else is generated.

```bash
npm run contract:export     # scenarios.ts → spec/
npm run contract:check      # CI guard: fails if spec/ drifted from scenarios.ts
```

Run `contract:check` in CI so the published data can never lag the source. To release, extract the
`spec/` folder to its own repo and tag it:

```bash
git subtree split --prefix=spec -b spec-dist      # first time; then push to the spec repo and tag
```

Semver on the spec: adding scenarios is a minor bump, changing or removing an expectation is a
major one. Providers pin a tag and bump it deliberately; when they do, any divergence shows up as a
red conformance check in their own CI. That red check is the compatibility signal — it's the whole
point of versioning the contract instead of letting it float.

## Adding a language

There's nothing to add here. A new-language provider reads the same `spec/` and writes its own
runner. If that language's Unleash SDK has an unusual offline story, document the seeding trick in
its repo next to the runner — that's the only genuinely new thing per language.
