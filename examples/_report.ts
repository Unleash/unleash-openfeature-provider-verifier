import type { Expectation } from "../src/contract/types.js";

/** Shared by the probes: compare one row's result to the contract and print PASS/FAIL. */
const pad = (s: string, n: number) => (s + " ".repeat(n)).slice(0, n);

export interface Got {
  value: unknown;
  variant?: string;
  errorCode?: string;
  reason?: string;
}

export function reportRow(id: string, expected: Expectation, got: Got): boolean {
  const pass =
    JSON.stringify(got.value) === JSON.stringify(expected.value) &&
    (!expected.variant || got.variant === expected.variant) &&
    (expected.errorCode ? got.errorCode === expected.errorCode : got.errorCode === undefined);

  console.log(`${pass ? "PASS" : "FAIL"}  ${pad(id, 28)}`);
  console.log(`        expect: ${JSON.stringify(expected)}`);
  console.log(`        got   : ${JSON.stringify(got)}`);
  return pass;
}
