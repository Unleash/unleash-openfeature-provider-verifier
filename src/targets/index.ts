import { referenceProviderTarget } from "./example-provider/index.js";
import { jsServerProviderTarget } from "./js-server-provider/index.js";
import type { ProviderTarget } from "./types.js";

/**
 * The list of providers the verifier checks.
 *
 * To add a new provider: create a new target folder and add it here.
 * This is the list the test scenarios iterates.
 */
export const targets: ProviderTarget[] = [jsServerProviderTarget, referenceProviderTarget];

export type { BackendControl, ProviderTarget, TargetHandle } from "./types.js";
