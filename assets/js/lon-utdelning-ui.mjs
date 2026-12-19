import { basicAllowance } from "./gransbelopp.mjs";
import { estimate } from "./lon-utdelning.mjs";

const year = document.querySelector("#comparison-year");
const baseAmount = document.querySelector("#dividend-base-amount");
const baseFormat = new Intl.NumberFormat("sv-SE");
const fields = document.querySelector("#comparison-fields");
const scope = document.querySelector("#comparison-scope");
const result = document.querySelector("#comparison-result");
const comparison = document.querySelector("#full-comparison");
const outside = document.querySelector("#outside-allowance");
const dividendBreakdown = document.querySelector("#dividend-breakdown");
const status = document.querySelector("#comparison-status");
const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const percent = new Intl.NumberFormat("sv-SE", { style: "percent", maximumFractionDigits: 2 });
const money = cents => currency.format(cents / 100);
const amount = id => document.getElementById(id).valueAsNumber;

function update(announce = false) {
  if (!scope.checked || !fields.matches(":valid")) {
    result.hidden = true;
    status.textContent = scope.checked
      ? "Fyll i giltiga belopp och en skattesats mellan 0 och 100 procent."
      : "Bekräfta först att grundmodellen gäller för dig.";
    return;
  }
  const values = estimate({
    year: Number(year.value),
    budget: amount("company-budget"),
    salaryTaxPercent: amount("extra-salary-tax"),
    allowance: amount("dividend-allowance"),
  });
  const { available, difference, dividendFits } = values;
  for (const cell of result.querySelectorAll("[data-result]")) {
    const value = values[cell.dataset.result];
    cell.textContent = value === null ? "" : money(value);
  }
  for (const cell of result.querySelectorAll("[data-tax-share]")) {
    const value = values[cell.dataset.taxShare];
    cell.textContent = value === null ? "" : available ? percent.format(value / available) : "–";
  }
  for (const bar of comparison.querySelectorAll("progress")) {
    bar.max = available || 1;
    bar.value = values[bar.dataset.net] ?? 0;
  }
  const summary = document.querySelector("#net-difference");
  summary.textContent = !dividendFits ? "" : difference === 0
    ? "Alternativen ger samma nettobelopp."
    : `${difference > 0 ? "Utdelning" : "Lön"} ger ${money(Math.abs(difference))} mer i handen i den här jämförelsen.`;
  comparison.hidden = !dividendFits;
  outside.hidden = dividendFits;
  dividendBreakdown.hidden = !dividendFits;
  result.hidden = false;
  status.textContent = dividendFits ? (announce ? summary.textContent : "")
    : "Beloppet efter bolagsskatt överstiger gränsbeloppet. Individuell beräkning krävs.";
}

for (const control of [fields, scope]) {
  control.addEventListener("input", () => update());
  control.addEventListener("change", () => update(true));
}
function updateBaseAmount() {
  baseAmount.textContent = `Grundbelopp ${year.value}: ${baseFormat.format(basicAllowance(Number(year.value)))} kr`;
}

year.addEventListener("change", updateBaseAmount);
updateBaseAmount();
scope.disabled = false;
fields.disabled = false;
update();
