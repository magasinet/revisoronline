import { estimate } from "./lonekostnad.mjs";

const fields = document.querySelector("#lonekostnad-fields");
const year = document.querySelector("#pay-year");
const birth = document.querySelector("#birth-year");
const pension = document.querySelector("#include-pension");
const pensionPercent = document.querySelector("#pension-percent");
const results = document.querySelector("#lonekostnad-result");
const status = document.querySelector("#lonekostnad-status");
const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const monthName = new Intl.DateTimeFormat("sv-SE", { month: "long", timeZone: "UTC" });
const numeric = id => document.querySelector(id).valueAsNumber;
const optional = id => document.querySelector(id).value === "" ? 0 : numeric(id);

function update() {
  pensionPercent.disabled = !pension.checked;
  birth.max = year.value;

  const invalid = Array.from(fields.querySelectorAll("input")).some(input => !input.validity.valid);
  if (invalid) {
    results.hidden = true;
    return;
  }

  const { monthly, annual, months } = estimate({
    salary: numeric("#gross-salary"),
    year: Number(year.value),
    month: Number(document.querySelector("#pay-month").value),
    birthYear: numeric("#birth-year"),
    pensionPercent: pension.checked ? numeric("#pension-percent") : 0,
    extras: optional("#extra-costs"),
  });

  for (const cell of results.querySelectorAll("[data-period]")) {
    const breakdown = cell.dataset.period === "annual" ? annual : monthly;
    cell.textContent = currency.format(breakdown[cell.dataset.cost] / 100);
  }
  for (const [index, row] of Array.from(results.querySelectorAll("#month-breakdown tr")).entries()) {
    const item = months[index];
    row.cells[0].textContent = monthName.format(new Date(Date.UTC(2026, index, 1)));
    row.cells[1].textContent = currency.format(item.fee / 100);
    row.cells[2].textContent = currency.format(item.total / 100);
  }
  document.querySelector("#payroll-rule").textContent = monthly.rule;
  results.hidden = false;
}

fields.addEventListener("input", update);
fields.addEventListener("change", () => {
  update();
  status.textContent = results.hidden
    ? "Kontrollera inmatningen. Använd giltiga årtal, procentsatser och belopp."
    : `Beräknad kostnad ${results.querySelector('[data-period="monthly"][data-cost="total"]').textContent} ` +
      `för vald månad och ${results.querySelector('[data-period="annual"][data-cost="total"]').textContent} för året.`;
});
fields.disabled = false;
update();
