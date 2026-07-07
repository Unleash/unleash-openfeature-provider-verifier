import { expect } from "vitest";
import type { Expectation } from "../src/contract/types.js";

/** The end result an OpenFeature evaluation returned — the fields the contract checks. */
export interface Result {
  value: unknown;
  variant?: string;
  errorCode?: string;
}

/**
 * The one place the tier rules live, shared by the server and web suites so they can't drift:
 *  - Tier 1 (every provider): value, and variant when the scenario sets one.
 *  - Tier 2 (local evaluators only): errorCode. The happy-path `reason` is never asserted.
 */
export function assertResult(got: Result, expected: Expectation, evaluatesLocally: boolean): void {
  expect(got.value).toEqual(expected.value);
  if (expected.variant) expect(got.variant).toBe(expected.variant);

  if (evaluatesLocally) {
    if (expected.errorCode) expect(got.errorCode).toBe(expected.errorCode);
    else expect(got.errorCode).toBeUndefined();
  }
}
