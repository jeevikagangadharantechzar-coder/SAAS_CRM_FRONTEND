// Document types selectable on an invoice (the title printed on the PDF).
// Keep the rules in sync with the backend's utils/invoiceType.js.
export const INVOICE_TYPES = ["Performa Invoice", "Credit Note", "Service Invoice"];

export const defaultInvoiceType = (status) => (status === "paid" ? "Service Invoice" : "Performa Invoice");

// Old records/drafts can hold a type that is no longer offered (e.g. "Invoice")
export const normalizeInvoiceType = (type, status) => {
  if (type === "Proforma Invoice") return "Performa Invoice";
  return INVOICE_TYPES.includes(type) ? type : defaultInvoiceType(status);
};

// Becoming paid makes it a Service Invoice, leaving paid makes it a Performa
// Invoice again. Unpaid <-> Partially Paid and Credit Notes keep their type.
export const invoiceTypeAfterStatusChange = (type, fromStatus, toStatus) => {
  const current = normalizeInvoiceType(type, fromStatus);
  if (current === "Credit Note") return current;
  const paidChanged = (fromStatus === "paid") !== (toStatus === "paid");
  return paidChanged ? defaultInvoiceType(toStatus) : current;
};
