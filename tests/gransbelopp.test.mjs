import test from "node:test";
import assert from "node:assert/strict";
import { estimate } from "../assets/js/gransbelopp.mjs";

const calculate = (input = {}) => estimate({
  year: 2026, ownership: 100, payroll: 0, relatedSalary: 0, saved: 0, shareCost: 0, ...input,
});

test("year-specific base and ownership share", () => {
  assert.equal(calculate().base, 322_400);
  assert.equal(calculate({ ownership: 25 }).base, 80_600);
  assert.equal(calculate({ year: 2027, ownership: 25 }).base, 83_400);
});

test("ownership share applies before the full wage deduction", () => {
  const values = { ownership: 50, payroll: 2_000_000, relatedSalary: 100_000 };
  assert.equal(calculate(values).salaryAllowance, 177_600);
  assert.equal(calculate({ ...values, year: 2027 }).salaryAllowance, 166_400);
});

test("wages just below, at, and above each deduction", () => {
  for (const [year, threshold] of [[2026, 644_800], [2027, 667_200]]) {
    for (const [offset, expected] of [[-1, 0], [0, 0], [1, 0.5]]) {
      assert.equal(calculate({ year, payroll: threshold + offset, relatedSalary: 10 }).salaryAllowance, expected);
    }
  }
});

test("the 50-times limit applies after calculating the wage allowance", () => {
  const wages = { payroll: 1_000_000, relatedSalary: 1_000 };
  assert.equal(calculate(wages).salaryAllowance, 50_000);
  assert.equal(calculate({ ...wages, relatedSalary: 0 }).salaryAllowance, 0);
});

test("share cost threshold and year-specific interest only on the excess", () => {
  for (const shareCost of [0, 99_999, 100_000]) {
    assert.equal(calculate({ shareCost }).interest, 0);
  }
  assert.equal(calculate({ shareCost: 200_000 }).interest, 11_550);
  assert.equal(calculate({ year: 2027, shareCost: 200_000 }).interest, 11_880);
});

test("saved allowance stays unchanged and illustration uses 20 percent", () => {
  const result = calculate({ year: 2027, ownership: 50, shareCost: 200_000, saved: 10_000.50 });
  assert.equal(result.savedAllowance, 10_000.50);
  assert.equal(result.total, 188_680.50);
  assert.equal(result.tax, 37_736.10);
  assert.equal(result.net, 150_944.40);
});

test("invalid years, ownership, amounts and inconsistent payroll are rejected", () => {
  for (const values of [
    { year: 2025 }, { ownership: 0 }, { ownership: 101 }, { saved: NaN }, { shareCost: -1 },
    { payroll: 100, relatedSalary: 101 },
  ]) assert.throws(() => calculate(values), RangeError);
});
