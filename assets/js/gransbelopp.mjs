const RULES = {
  2026: { base: 322_400, deduction: 644_800, interestRate: 0.1155 },
  2027: { base: 333_600, deduction: 667_200, interestRate: 0.1188 },
};

export function basicAllowance(year) {
  return RULES[year].base;
}

const round = value => Math.round(value * 100) / 100;

export function estimate({ year, ownership, payroll, relatedSalary, saved, shareCost }) {
  if (![2026, 2027].includes(year) ||
      !Number.isFinite(ownership) || ownership <= 0 || ownership > 100 ||
      ![payroll, relatedSalary, saved, shareCost].every(value =>
        Number.isFinite(value) && value >= 0 && value <= 1_000_000_000_000
      ) || relatedSalary > payroll) {
    throw new RangeError("Ogiltigt underlag för gränsbelopp.");
  }

  const rule = RULES[year];
  const base = round(basicAllowance(year) * ownership / 100);
  const payrollShare = payroll * ownership / 100;
  const salaryLimit = relatedSalary * 50;
  const salaryAllowance = round(Math.min(Math.max(0, payrollShare - rule.deduction) / 2, salaryLimit));
  const interest = round(Math.max(0, shareCost - 100_000) * rule.interestRate);
  const savedAllowance = round(saved);
  const total = round(base + salaryAllowance + interest + savedAllowance);
  const tax = round(total * 0.20);
  const net = round(total - tax);
  return { base, salaryAllowance, interest, savedAllowance, total, tax, net, salaryLimit };
}
