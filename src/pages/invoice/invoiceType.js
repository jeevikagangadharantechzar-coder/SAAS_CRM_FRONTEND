// Invoice type (the title printed on the PDF) depends on the status. The backend
// enforces the same rule in utils/invoiceType.js — keep them in sync.

// Types selectable for a status; the first one is the default
export const invoiceTypesFor = (status) =>
  status === "paid" ? ["Service Invoice"] : ["Proforma Invoice", "Credit Note"];

// Keeps the type when the status allows it, otherwise the status's default
// (an old "Performa Invoice" is not in the list, so it becomes "Proforma Invoice")
export const resolveInvoiceType = (type, status) => {
  const allowed = invoiceTypesFor(status);
  return allowed.includes(type) ? type : allowed[0];
};
