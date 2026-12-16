// Excel export of the Incentives list: every row matching the page's current
// filters + search (not just the page on screen).
import { exportRowsToExcel } from "../../utils/excelImportExport";
import { INCENTIVE_STATUS, daysToPay, incentiveApi, paymentLabel, personName } from "./incentiveUtils";

// The calendar day as shown on screen (local time) → same day in the sheet
const day = (v) => {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? ""
    : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const columnsFor = (currency) => [
  { key: "invoice", label: "Invoice" },
  { key: "deal", label: "Deal" },
  { key: "person", label: "Sales Person" },
  { key: "invoicePaid", label: "Invoice Paid On", type: "date" },
  { key: "invoiceAmount", label: `Invoice Amount (${currency})`, type: "number" },
  { key: "tax", label: "Tax" },
  { key: "percent", label: "Incentive %", type: "number" },
  { key: "amount", label: `Incentive (${currency})`, type: "number" },
  { key: "stage", label: "Stage" },
  { key: "method", label: "Payment Method" },
  { key: "paidOn", label: "Pay Date", type: "date" },
  { key: "daysToPay", label: "Days To Pay", type: "number" },
  { key: "reference", label: "Reference No." },
  { key: "notes", label: "Notes", wrap: true },
];

/** Downloads the sheet; returns how many incentives it holds (0 = nothing to export). */
export const exportIncentivesToExcel = async (filters) => {
  const data = await incentiveApi("get", "/export", null, filters);
  const list = data.incentives || [];
  if (!list.length) return 0;

  const rows = list.map((r) => ({
    invoice: r.invoiceNumber,
    deal: r.dealName || "",
    person: personName(r.salesPerson),
    invoicePaid: day(r.invoicePaidAt),
    invoiceAmount: r.tenantBaseAmount,
    tax: r.taxExcluded ? "Without tax" : "With tax",
    percent: r.percentage,
    amount: r.tenantAmount,
    stage: `${INCENTIVE_STATUS[r.status]?.label || r.status}${r.needsReview ? " (needs review)" : ""}`,
    method: r.payment ? paymentLabel(r.payment) : "",
    paidOn: day(r.payment?.paidOn),
    daysToPay: daysToPay(r) ?? "",
    reference: r.payment?.reference || "",
    notes: r.payment?.notes || r.statusNote || "",
  }));

  // One total per stage present, so rejected / cancelled never mix into the rest
  const totals = Object.entries(INCENTIVE_STATUS)
    .map(([key, s]) => ({ label: s.label, rows: list.filter((r) => r.status === key) }))
    .filter((t) => t.rows.length)
    .map((t) => ({
      invoice: `TOTAL ${t.label.toUpperCase()} (${t.rows.length})`,
      amount: round2(t.rows.reduce((s, r) => s + (Number(r.tenantAmount) || 0), 0)),
    }));

  await exportRowsToExcel([...rows, {}, ...totals], columnsFor(data.currency), `incentives_${day(new Date())}.xlsx`, "Incentives");
  return list.length;
};
