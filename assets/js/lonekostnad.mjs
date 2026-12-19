const FULL_RATE = 3142;
const PENSION_RATE = 1021;
const YOUTH_RATE = 2081;
const YOUTH_LIMIT = 25_000 * 100;
const PENSION_TAX = 2426;

function payrollFee(salary, year, month, birthYear) {
  if (birthYear <= 1937) return { fee: 0, rule: "Ingen arbetsgivaravgift för födda 1937 eller tidigare." };
  if (year - birthYear >= 68) {
    return { fee: Math.round(salary * PENSION_RATE / 10_000), rule: "Ålderspensionsavgift på 10,21 %." };
  }

  const youthPeriod = year === 2026 ? month >= 4 : month <= 9;
  const ageDuringYear = year - birthYear;
  if (youthPeriod && ageDuringYear >= 19 && ageDuringYear <= 23) {
    const reduced = Math.min(salary, YOUTH_LIMIT);
    const fee = Math.round((reduced * YOUTH_RATE + (salary - reduced) * FULL_RATE) / 10_000);
    return { fee, rule: "Ungdomsnedsättning. 20,81 % upp till 25 000 kr, därefter 31,42 %." };
  }
  return { fee: Math.round(salary * FULL_RATE / 10_000), rule: "Full arbetsgivaravgift på 31,42 %." };
}

export function estimate({ salary, year, month, birthYear, pensionPercent, extras }) {
  if (![2026, 2027].includes(year) ||
      !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(birthYear) || birthYear < 1900 || birthYear > year ||
      ![salary, extras].every(amount => Number.isFinite(amount) && amount >= 0 && amount <= 100_000_000) ||
      !Number.isFinite(pensionPercent) || pensionPercent < 0 || pensionPercent > 100) {
    throw new RangeError("Ogiltigt underlag för lönekostnad.");
  }

  // Calculate in öre and round each component for each payment month.
  const gross = Math.round(salary * 100);
  const extraCost = Math.round(extras * 100);
  const pension = Math.round(gross * pensionPercent / 100);
  const pensionTax = Math.round(pension * PENSION_TAX / 10_000);
  const months = Array.from({ length: 12 }, (_, index) => {
    const { fee, rule } = payrollFee(gross, year, index + 1, birthYear);
    const total = gross + fee + pension + pensionTax + extraCost;
    return { gross, fee, pension, pensionTax, extras: extraCost, total, rule };
  });
  const monthly = months[month - 1];
  const annual = Object.fromEntries(
    ["gross", "fee", "pension", "pensionTax", "extras", "total"].map(key =>
      [key, months.reduce((sum, item) => sum + item[key], 0)])
  );
  return { monthly, annual, months };
}
