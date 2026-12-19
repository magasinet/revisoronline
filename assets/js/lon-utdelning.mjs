const RULES = {
  2026: { employer: 3142, corporate: 2060, dividend: 2000 },
  2027: { employer: 3142, corporate: 2060, dividend: 2000 },
};

export function estimate({ year, budget, salaryTaxPercent, allowance }) {
  const rules = RULES[year];
  if (!Object.hasOwn(RULES, year) ||
      ![budget, allowance].every(value => Number.isFinite(value) && value >= 0 && value <= 1_000_000_000) ||
      !Number.isFinite(salaryTaxPercent) || salaryTaxPercent < 0 || salaryTaxPercent > 100) {
    throw new RangeError("Ogiltigt underlag för jämförelsen.");
  }
  // Work in öre and round each tax once. Allocate any rounding difference to gross salary.
  const available = Math.round(budget * 100);
  const gross = Math.round(available * 10_000 / (10_000 + rules.employer));
  const employerFee = available - gross;
  const salaryTax = Math.round(gross * salaryTaxPercent / 100);
  const salaryTotalTax = employerFee + salaryTax;
  const salaryNet = available - salaryTotalTax;
  const corporateTax = Math.round(available * rules.corporate / 10_000);
  const afterCorporateTax = available - corporateTax;
  const dividendFits = afterCorporateTax <= Math.round(allowance * 100);
  const dividendTax = dividendFits ? Math.round(afterCorporateTax * rules.dividend / 10_000) : null;
  const dividendTotalTax = dividendFits ? corporateTax + dividendTax : null;
  const dividendNet = dividendFits ? available - dividendTotalTax : null;

  return {
    available, gross, employerFee, salaryTax, salaryTotalTax, salaryNet,
    corporateTax, afterCorporateTax, dividendTax, dividendTotalTax, dividendNet,
    difference: dividendFits ? dividendNet - salaryNet : null,
    dividendFits,
  };
}
