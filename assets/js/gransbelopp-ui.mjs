import { estimate } from "./gransbelopp.mjs";

const fields = document.querySelector("#gransbelopp-fields");
const scope = document.querySelector("#calculation-scope");
const year = document.querySelector("#income-year");
const result = document.querySelector("#gransbelopp-result");
const status = document.querySelector("#gransbelopp-status");
const currency = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const amount = id => document.getElementById(id).valueAsNumber;

function update(announce = false) {
  const wageYear = Number(year.value) - 1;
  for (const label of document.querySelectorAll("[data-wage-year]")) {
    label.textContent = wageYear;
  }
  result.hidden = true;
  if (scope.value !== "supported") {
    status.textContent = scope.value === "outside"
      ? "Det här fallet kräver en individuell beräkning."
      : "Bekräfta först om grundmodellen gäller för dig.";
    return;
  }

  const payroll = amount("annual-payroll");
  const relatedSalary = amount("related-salary");
  const salary = document.getElementById("related-salary");
  salary.setCustomValidity(relatedSalary > payroll
    ? "Löneersättningen får inte överstiga företagets totala löneunderlag." : "");
  const invalid = Array.from(fields.querySelectorAll("input")).find(input => !input.validity.valid);
  if (invalid) {
    status.textContent = announce
      ? `${invalid.labels[0].textContent}. ${invalid.validationMessage}`
      : "Kontrollera inmatningen.";
    return;
  }

  const values = estimate({
    year: Number(year.value), ownership: amount("ownership"),
    payroll, relatedSalary, saved: amount("saved-allowance"), shareCost: amount("share-cost"),
  });
  for (const item of result.querySelectorAll("[data-result]")) {
    item.textContent = currency.format(values[item.dataset.result]);
  }
  result.hidden = false;
  status.textContent = announce ? `Beräknat gränsbelopp ${currency.format(values.total)}.` : "";
}

for (const control of [fields, scope]) {
  control.addEventListener("input", () => update());
  control.addEventListener("change", () => update(true));
}
scope.disabled = false;
fields.disabled = false;
update();
