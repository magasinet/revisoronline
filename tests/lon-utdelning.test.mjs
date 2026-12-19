import test from "node:test";
import assert from "node:assert/strict";
import { estimate } from "../assets/js/lon-utdelning.mjs";

const calculate = (input = {}) => estimate({
  year: 2026, budget: 100_000, salaryTaxPercent: 32, allowance: 79_400, ...input,
});

test("both years compare the same budget with the specified rates", () => {
  for (const year of [2026, 2027]) {
    const result = calculate({ year });
    assert.equal(result.gross, 7_609_192);
    assert.equal(result.employerFee, 2_390_808);
    assert.equal(result.salaryTax, 2_434_941);
    assert.equal(result.salaryNet, 5_174_251);
    assert.equal(result.corporateTax, 2_060_000);
    assert.equal(result.afterCorporateTax, 7_940_000);
    assert.equal(result.dividendTax, 1_588_000);
    assert.equal(result.dividendNet, 6_352_000);
    assert.equal(result.difference, 1_177_749);
    assert.equal(result.salaryNet + result.salaryTotalTax, result.available);
    assert.equal(result.dividendNet + result.dividendTotalTax, result.available);
  }
});

test("dividend comparison is suppressed one öre over the allowance", () => {
  const below = calculate({ allowance: 79_399.99 });
  assert.equal(below.dividendFits, false);
  for (const key of ["dividendTax", "dividendNet", "dividendTotalTax", "difference"]) {
    assert.equal(below[key], null);
  }
  assert.equal(calculate().dividendFits, true);
  assert.equal(calculate({ allowance: 79_400.01 }).dividendFits, true);
});

test("zero and full salary tax work without negative net values", () => {
  assert.equal(calculate({ salaryTaxPercent: 0 }).salaryNet, calculate().gross);
  assert.equal(calculate({ salaryTaxPercent: 100 }).salaryNet, 0);
  assert.equal(calculate({ budget: 0, allowance: 0 }).difference, 0);
  assert.ok(calculate({ salaryTaxPercent: 0 }).difference < 0);
});

test("rounding preserves the budget even for tiny payments", () => {
  for (const budget of [0.01, 0.02, 0.99, 123.45]) {
    const result = calculate({ budget });
    assert.equal(result.gross + result.employerFee, result.available);
    assert.equal(result.dividendNet + result.dividendTotalTax, result.available);
  }
});

test("rejects unsupported years and invalid amounts or percentages", () => {
  for (const values of [
    { year: 2028 }, { budget: -1 }, { allowance: NaN }, { salaryTaxPercent: -1 }, { salaryTaxPercent: 100.01 },
  ]) assert.throws(() => calculate(values), RangeError);
});
