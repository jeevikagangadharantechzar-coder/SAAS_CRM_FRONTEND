import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { useModal } from "../../context/ModalContext";
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { INDIAN_STATES, GST_SLABS } from "../../constants/indianStates";
import { validateForm, showValidationToast, requiredFields, requiredString } from "../../utils/formValidation";
import { invoiceTypesFor, resolveInvoiceType } from "./invoiceType";

const invoiceRequiredSchema = requiredFields({
  assignTo: requiredString("Sales user"),
  issueDate: requiredString("Issue date"),
  dueDate: requiredString("Due date"),
  deal: requiredString("Deal"),
});

const CURRENCY_SYMBOL_MAP = { "₹": "INR", "$": "USD", "€": "EUR", "£": "GBP" };
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const MAX_INVOICE_PRICE = 999999999999.99; // 12 digits — well below the ~21-digit threshold where number inputs switch to scientific notation

// Truncates (rather than replaces) an in-progress price string to 12 integer
// digits + 2 decimal digits, so extra keystrokes past the limit are simply
// ignored instead of the field jumping to an unrelated max value.
const sanitizePriceInput = (raw) => {
  if (raw === "") return "";
  let cleaned = raw.replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
  }
  const [intPart, decPart] = cleaned.split(".");
  const boundedInt = intPart.slice(0, 12);
  return decPart !== undefined ? `${boundedInt}.${decPart.slice(0, 2)}` : boundedInt;
};

// Strips minus signs (and any other non-numeric junk) so a discount can
// never go negative and flip into a surcharge; percentage is capped at 100
// and a fixed amount is capped at the price, since a discount can't exceed
// the full price either way.
const sanitizeDiscountInput = (raw, discountType, price) => {
  if (raw === "") return "";
  let cleaned = raw.replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
  }
  if (discountType === "percentage" && Number(cleaned) > 100) {
    cleaned = "100";
  }
  if (discountType === "fixed") {
    const maxPrice = Number(price) || 0;
    if (maxPrice > 0 && Number(cleaned) > maxPrice) {
      cleaned = String(maxPrice);
    }
  }
  return cleaned;
};

const EMPTY_INVOICE_DATA = {
  assignTo: "",
  issueDate: "",
  dueDate: "",
  status: "unpaid",
  deal: "",
  price: 0,
  tax: "0",
  taxType: "none",
  discountType: "none",
  discountValue: 0,
  note: "",
  currency: "INR",
  invoiceType: "Proforma Invoice",
  clientName: "",
  clientEmail: "",
  clientPhone: "",
  billingAddress: "",
  clientTaxId: "",
  poNumber: "",
  clientState: "",
};

// Fields prefilled from a deal when it's chosen — all still editable afterwards.
const getDealAutofill = (deal) => {
  const fields = {
    clientName: deal.companyName || deal.dealName || "",
    clientEmail: deal.email || "",
    clientPhone: deal.phoneNumber || "",
    billingAddress: deal.address || "",
  };
  if (deal.value) {
    const raw = String(deal.value);
    const rawCurrency = raw.replace(/[\d.,\s]/g, "").trim();
    fields.price = Number(raw.replace(/[^0-9.]/g, ""));
    fields.currency = CURRENCY_SYMBOL_MAP[rawCurrency] || rawCurrency.toUpperCase() || "INR";
  }
  if (INDIAN_STATES.includes(deal.state)) fields.clientState = deal.state;
  const assignee = deal.assignedTo?._id || deal.assignedTo;
  if (assignee) fields.assignTo = assignee;
  return fields;
};

// "MM/DD/YYYY" (the form's stored date format) back to a Date for the pickers
const parseMMDDYYYY = (value) => {
  const [mm, dd, yyyy] = (value || "").split("/").map(Number);
  return mm && dd && yyyy ? new Date(yyyy, mm - 1, dd) : null;
};

// Same result as picking `status` in the form's dropdown, incl. the invoice type
const withStatus = (data, status) => ({
  ...data,
  status,
  invoiceType: resolveInvoiceType(data.invoiceType, status),
});

const readDraft = (key) => {
  try {
    const draft = JSON.parse(localStorage.getItem(key) || "null");
    if (!draft?.invoiceData) return null;
    const invoiceData = { ...EMPTY_INVOICE_DATA, ...draft.invoiceData };
    invoiceData.invoiceType = resolveInvoiceType(invoiceData.invoiceType, invoiceData.status);
    return { ...draft, invoiceData };
  } catch {
    return null;
  }
};

const InvoiceModal = ({ onInvoiceSaved, editingInvoice, presetDeal }) => {
  const API_URL = import.meta.env.VITE_API_URL;
  const { isOpen, closeModal } = useModal();

  // The logged-in admin — /users/sales only returns sales people, so without
  // this an admin could never pick themselves in "Assign To".
  const currentUser = (() => {
    try { return JSON.parse(localStorage.getItem("user") || "{}") || {}; } catch { return {}; }
  })();
  const isAdminUser = currentUser?.role?.name?.toLowerCase() === "admin";
  const adminLabel =
    `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() ||
    currentUser.name ||
    currentUser.email ||
    "Admin";

  const [salesUsers, setSalesUsers] = useState([]);
  const [deals, setDeals] = useState([]);
  const [selectedDealRequirement, setSelectedDealRequirement] = useState(null);
  const [invoiceData, setInvoiceData] = useState(EMPTY_INVOICE_DATA);
  // Ad-hoc fields the admin adds for invoices that need something the fixed form doesn't cover
  const [customFields, setCustomFields] = useState([]);
  // Optional itemized split of the price (e.g. Frontend 5000 / Backend 2000) —
  // display-only, the price/tax/total logic below doesn't depend on it
  const [breakdown, setBreakdown] = useState([]);
  // What the per-row quantity column means on this invoice (its printed header)
  const [quantityLabel, setQuantityLabel] = useState("Hours");
  // Default HSN/SAC code from Settings > Business Details, prefilled on new rows
  const [defaultSacCode, setDefaultSacCode] = useState("");
  // The company's own GST state, set once in Settings > Business Details and reused here
  const [companyState, setCompanyState] = useState("");
  // Amount typed in "Amount Received Now" — only used for paid/partially_paid statuses
  const [paymentReceivedNow, setPaymentReceivedNow] = useState("");
  const [note, setNote] = useState("");
  const [isNoteVisible, setIsNoteVisible] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [issueDateObj, setIssueDateObj] = useState(null);
  const [dueDateObj, setDueDateObj] = useState(null);
  const issueDateRef = useRef(null);
  const dueDateRef = useRef(null);

  // Unsaved form contents are autosaved per user + per invoice/deal, so closing
  // the modal (or an accidental outside click) never loses what was typed.
  const draftKey = `invoiceDraft:${currentUser._id || "me"}:${
    editingInvoice?._id || (presetDeal ? `deal-${presetDeal._id}` : "new")
  }`;
  const baseFormRef = useRef(null); // the untouched form for this open, to tell real edits apart
  const draftTimerRef = useRef(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const toMMDDYYYY = (isoOrDate) => {
    if (!isoOrDate) return { formatted: "", obj: null };
    const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return { formatted: `${mm}/${dd}/${d.getFullYear()}`, obj: d };
  };

  const applyForm = (form, issueObj, dueObj, dealInfo) => {
    setInvoiceData(form.invoiceData);
    setIssueDateObj(issueObj);
    setDueDateObj(dueObj);
    setNote(form.invoiceData.note || "");
    setIsNoteVisible(!!form.invoiceData.note);
    setPaymentReceivedNow(form.paymentReceivedNow);
    setCustomFields(form.customFields);
    setBreakdown(form.breakdown);
    setQuantityLabel(form.quantityLabel);
    setSelectedDealRequirement(dealInfo || null);
  };

  // Load editing invoice / preset deal / blank form — then restore a saved draft over it
  useEffect(() => {
    let invoiceFields = { ...EMPTY_INVOICE_DATA };
    let customFieldsInit = [];
    let breakdownInit = [];
    let quantityLabelInit = "Hours";
    let issueObj = null;
    let dueObj = null;
    let dealInfo = null;

    if (editingInvoice) {
      const issue = toMMDDYYYY(editingInvoice.issueDate);
      const due = toMMDDYYYY(editingInvoice.dueDate);
      invoiceFields = {
        ...invoiceFields,
        // Fall back to the deal's own assigned sales person if this invoice
        // was saved without one (e.g. created from the Deal page before this
        // field was auto-filled) — otherwise every edit silently fails
        // validation on a required field with no obvious cause.
        assignTo: editingInvoice.assignTo?._id || presetDeal?.assignedTo?._id || presetDeal?.assignedTo || "",
        issueDate: issue.formatted,
        dueDate: due.formatted,
        status: editingInvoice.status || "unpaid",
        deal: editingInvoice.items?.[0]?.deal?._id || "",
        price: editingInvoice.items?.[0]?.price || 0,
        tax: editingInvoice.tax?.toString() || "0",
        taxType: editingInvoice.taxType || "none",
        discountType: editingInvoice.discountType || "none",
        discountValue: editingInvoice.discountValue || 0,
        note: editingInvoice.note || "",
        currency: editingInvoice.currency || "INR",
        invoiceType: resolveInvoiceType(editingInvoice.invoiceType, editingInvoice.status),
        clientName: editingInvoice.clientName || "",
        clientEmail: editingInvoice.clientEmail || "",
        clientPhone: editingInvoice.clientPhone || "",
        billingAddress: editingInvoice.billingAddress || "",
        clientTaxId: editingInvoice.clientTaxId || "",
        poNumber: editingInvoice.poNumber || "",
        clientState: editingInvoice.clientState || "",
      };
      // Dragged to another status in the pipeline view — preselect it, not saved yet
      if (editingInvoice.pendingStatus) invoiceFields = withStatus(invoiceFields, editingInvoice.pendingStatus);
      issueObj = issue.obj;
      dueObj = due.obj;
      customFieldsInit = (editingInvoice.customFields || []).map((f) => ({ ...f }));
      breakdownInit = (editingInvoice.breakdown || []).map((r) => ({
        label: r.label,
        amount: String(r.amount ?? ""),
        hsnSac: r.hsnSac || "",
        quantity: r.quantity === null || r.quantity === undefined ? "" : String(r.quantity),
      }));
      quantityLabelInit = editingInvoice.quantityLabel || "Hours";
      dealInfo = deals.find((d) => d._id === editingInvoice.items?.[0]?.deal?._id);
    } else if (presetDeal) {
      // Opened from a Deal's own Invoice tab — skip the deal-select dropdown
      // entirely and prefill from the deal object we already have, same
      // fields the "deal" branch of handleChange fills in for the dropdown flow.
      invoiceFields = { ...invoiceFields, deal: presetDeal._id, ...getDealAutofill(presetDeal) };
      dealInfo = presetDeal;
    }

    const base = {
      invoiceData: invoiceFields,
      customFields: customFieldsInit,
      breakdown: breakdownInit,
      quantityLabel: quantityLabelInit,
      paymentReceivedNow: "",
    };
    baseFormRef.current = { form: base, issueObj, dueObj, dealInfo };

    const draft = isOpen ? readDraft(draftKey) : null;
    if (draft) {
      // The status just dragged to wins over the one in an older draft
      if (editingInvoice?.pendingStatus) draft.invoiceData = withStatus(draft.invoiceData, editingInvoice.pendingStatus);
      applyForm(
        { ...base, ...draft },
        parseMMDDYYYY(draft.invoiceData.issueDate),
        parseMMDDYYYY(draft.invoiceData.dueDate),
        deals.find((d) => d._id === draft.invoiceData.deal) || dealInfo
      );
    } else {
      applyForm(base, issueObj, dueObj, dealInfo);
    }
    setDraftRestored(!!draft);
    setConfirmCloseOpen(false);
    setValidationErrors({});
  }, [editingInvoice, isOpen, deals, presetDeal, draftKey]);

  // Writes the current form as a draft — or removes it when nothing differs
  // from the untouched form, so opening and closing never leaves a stale draft.
  const saveDraftNow = () => {
    try {
      const snapshot = JSON.stringify({ invoiceData, customFields, breakdown, quantityLabel, paymentReceivedNow });
      if (snapshot === JSON.stringify(baseFormRef.current?.form)) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, snapshot);
    } catch {
      // storage full/blocked — the form still works, just without a draft
    }
  };

  const clearDraft = () => {
    clearTimeout(draftTimerRef.current);
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
  };

  // Debounced autosave while the modal is open
  useEffect(() => {
    if (!isOpen) return undefined;
    draftTimerRef.current = setTimeout(saveDraftNow, 400);
    return () => clearTimeout(draftTimerRef.current);
    // saveDraftNow only reads the form state listed here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, invoiceData, customFields, breakdown, quantityLabel, paymentReceivedNow]);

  // X button — closes straight away, keeping the draft
  const closeKeepingDraft = () => {
    clearTimeout(draftTimerRef.current);
    saveDraftNow();
    setConfirmCloseOpen(false);
    closeModal();
  };

  const discardDraftAndClose = () => {
    clearDraft();
    setConfirmCloseOpen(false);
    closeModal();
  };

  // Resets the open form back to its untouched state and drops the draft
  const handleDiscardDraft = () => {
    clearDraft();
    const { form, issueObj, dueObj, dealInfo } = baseFormRef.current;
    applyForm(form, issueObj, dueObj, dealInfo);
    setDraftRestored(false);
    setValidationErrors({});
  };

  // Outside click / Escape asks first instead of closing the form outright
  const handleOutsidePointerDown = (e) => {
    e.preventDefault();
    if (e.target?.closest?.(".Toastify, .react-datepicker, .react-datepicker-popper")) return;
    setConfirmCloseOpen(true);
  };

  // Fetch sales users
  useEffect(() => {
    const fetchSalesUsers = async () => {
      try {
        const token = localStorage.getItem("token");
        // console.log(token);

        const response = await axios.get(`${API_URL}/users/sales`, {
  headers: { Authorization: `Bearer ${token}` },
});
setSalesUsers(response.data.users);
      } catch {
       // toast.error("Failed to fetch sales users");
      }
    };
    fetchSalesUsers();
  }, []);

  // Fetch deals
  useEffect(() => {
    const fetchDeals = async () => {
      const token = localStorage.getItem("token");
      try {
        const response = await axios.get(`${API_URL}/deals/getAll`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.data) setDeals(response.data);
      } catch {
        toast.error("Failed to fetch deals");
      }
    };
    fetchDeals();
  }, []);

  // Fetch the company's own GST state, set in Settings > Business Details
  useEffect(() => {
    const fetchCompanyState = async () => {
      try {
        const { data } = await axios.get(`${API_URL}/settings`);
        setCompanyState(data?.state || "");
        setDefaultSacCode(data?.defaultSacCode || "");
      } catch {
        // GST split just won't be shown until this loads — non-blocking
      }
    };
    fetchCompanyState();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "price") {
      // Stop accepting digits past a sane length instead of typing — keeps
      // whatever the user actually entered rather than snapping to a fixed
      // max, while still staying well below the ~21-digit threshold where
      // number inputs flip into scientific notation.
      setInvoiceData((prev) => ({ ...prev, price: sanitizePriceInput(value) }));
      return;
    }

    if (name === "discountValue") {
      const isNegative = value.trim().startsWith("-");
      const numericValue = Number(value);
      const isValidNumber = !isNegative && value !== "" && !Number.isNaN(numericValue);
      const exceedsPrice =
        isValidNumber &&
        invoiceData.discountType === "fixed" &&
        numericValue > (Number(invoiceData.price) || 0);
      const exceedsPercent =
        isValidNumber && invoiceData.discountType === "percentage" && numericValue > 100;
      setValidationErrors((prev) => ({
        ...prev,
        discountValue: isNegative
          ? "Negative value is not allowed."
          : exceedsPrice
          ? "Discount cannot exceed the total price."
          : exceedsPercent
          ? "Discount cannot exceed 100%."
          : undefined,
      }));
      setInvoiceData((prev) => ({
        ...prev,
        discountValue: sanitizeDiscountInput(value, prev.discountType, prev.price),
      }));
      return;
    }

    // The status decides the type: Paid is always a Service Invoice, nothing else is
    if (name === "status") {
      setInvoiceData((prev) => withStatus(prev, value));
      return;
    }

    // Creating a Service Invoice directly — it is always Paid, so the status follows
    if (name === "invoiceType" && value === "Service Invoice") {
      setInvoiceData((prev) => withStatus(prev, "paid"));
      return;
    }

    setInvoiceData((prev) => ({ ...prev, [name]: value }));

    if (name === "deal") {
      const selectedDeal = deals.find((d) => d._id === value);
      setSelectedDealRequirement(selectedDeal || null);

      // Autofill everything the invoice needs from the deal — still editable below
      if (selectedDeal) {
        setInvoiceData((prev) => ({ ...prev, ...getDealAutofill(selectedDeal) }));
      }
      if (selectedDeal?.items?.length > 0) {
        setBreakdown(
          selectedDeal.items.map((it) => ({
            label: it.name || "Item",
            amount: String(it.lineTotal || (Number(it.unitPrice || 0) * (Number(it.quantity) || 1))),
            hsnSac: it.hsnSac || defaultSacCode,
            quantity: String(it.quantity || 1),
          }))
        );
      }
    }
  };

  // Custom fields
  const handleAddCustomField = () => {
    setCustomFields((prev) => [...prev, { label: "", type: "text", value: "" }]);
  };
  const handleCustomFieldChange = (index, key, value) => {
    setCustomFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, [key]: value } : f))
    );
  };
  const handleRemoveCustomField = (index) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  // Item breakdown — fully optional; a row counts once it has a name or an amount
  const handleAddBreakdownRow = () => {
    setBreakdown((prev) => [
      ...prev,
      { label: "", amount: "", hsnSac: defaultSacCode, quantity: "" },
    ]);
  };
  const handleBreakdownChange = (index, key, value) => {
    // amount/quantity take the same bounded numeric input as the price;
    // HSN/SAC codes are numeric and at most 8 digits
    const cleaned =
      key === "amount" || key === "quantity"
        ? sanitizePriceInput(value)
        : key === "hsnSac"
        ? value.replace(/\D/g, "").slice(0, 8)
        : value;
    setBreakdown((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: cleaned } : r)));
  };
  const handleRemoveBreakdownRow = (index) => {
    setBreakdown((prev) => prev.filter((_, i) => i !== index));
  };
  // A row counts once it has a name, amount or quantity — the prefilled default
  // HSN/SAC alone doesn't make an untouched new row "filled"
  const filledBreakdown = breakdown.filter(
    (r) => r.label.trim() || String(r.amount).trim() !== "" || String(r.quantity ?? "").trim() !== ""
  );
  const breakdownSum = filledBreakdown.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const handleIssueDateChange = (date) => {
    setIssueDateObj(date);
    if (date) {
      const { formatted } = toMMDDYYYY(date);
      setInvoiceData((prev) => ({ ...prev, issueDate: formatted }));
      setValidationErrors((prev) => ({ ...prev, issueDate: "" }));
      // Re-validate due date if it's now before the new issue date
      if (dueDateObj) {
        if (dueDateObj < date) {
          setValidationErrors((prev) => ({
            ...prev,
            dueDate: "Due date must be on or after the issue date.",
          }));
        } else if (validationErrors.dueDate) {
          setValidationErrors((prev) => ({ ...prev, dueDate: "" }));
        }
      }
    } else {
      setInvoiceData((prev) => ({ ...prev, issueDate: "" }));
      setValidationErrors((prev) => ({ ...prev, issueDate: "Issue Date is required." }));
    }
  };

  const handleDueDateChange = (date) => {
    setDueDateObj(date);
    if (date) {
      const { formatted } = toMMDDYYYY(date);
      setInvoiceData((prev) => ({ ...prev, dueDate: formatted }));
      if (validationErrors.dueDate) {
        const err =
          issueDateObj && date < issueDateObj
            ? "Due date must be on or after the issue date."
            : "";
        setValidationErrors((prev) => ({ ...prev, dueDate: err }));
      }
    } else {
      setInvoiceData((prev) => ({ ...prev, dueDate: "" }));
      if (validationErrors.dueDate) {
        setValidationErrors((prev) => ({ ...prev, dueDate: "Due Date is required." }));
      }
    }
  };

  // Notes
  const handleAddNoteClick = () => setIsNoteVisible(true);
  const handleNoteChange = (e) => {
    setNote(e.target.value);
    setInvoiceData((prev) => ({ ...prev, note: e.target.value }));
  };
  const handleRemoveNoteClick = () => {
    setIsNoteVisible(false);
    setNote("");
    setInvoiceData((prev) => ({ ...prev, note: "" }));
  };

  // Validation
  const validateInputs = () => {
    const { price, status } = invoiceData;
    // Mandatory fields (zod); the checks below cover format and amounts.
    const errors = { ...validateForm(invoiceRequiredSchema, invoiceData, { toast: false }).errors };

    if (price <= 0) errors.price = "Price must be greater than 0.";

    if (issueDateObj && dueDateObj && dueDateObj < issueDateObj) {
      errors.dueDate = "Due date must be on or after the issue date.";
    }

    if (customFields.some((f) => !f.label.trim())) {
      errors.customFields = "Every custom field needs a name.";
    }

    // Breakdown is optional, but once any row is filled it has to add up to the price
    if (filledBreakdown.length > 0) {
      const priceNum = Number(price) || 0;
      if (filledBreakdown.some((r) => !r.label.trim() || !(Number(r.amount) > 0))) {
        errors.breakdown = "Every breakdown item needs a name and an amount greater than 0.";
      } else if (Math.abs(breakdownSum - priceNum) > 0.01) {
        errors.breakdown = `Breakdown items total ${breakdownSum.toFixed(2)} but the price is ${priceNum.toFixed(2)} — they must match.`;
      }
    }

    if (
      invoiceData.currency === "INR" &&
      invoiceData.clientTaxId.trim() &&
      !GSTIN_PATTERN.test(invoiceData.clientTaxId.trim().toUpperCase())
    ) {
      errors.clientTaxId = "Enter a valid 15-character GSTIN.";
    }

    // Paid and Partially Paid both require an entered amount — unless the invoice was
    // already saved as Paid, in which case status/payment are locked and nothing new is collected
    const statusLocked = editingInvoice?.status === "paid";
    const requiresPaymentEntry = !statusLocked && ["paid", "partially_paid"].includes(status);
    const entered = Number(paymentReceivedNow) || 0;

    if (requiresPaymentEntry && !(entered > 0)) {
      errors.paymentReceivedNow = "Amount received is required.";
    } else if (!statusLocked && (status === "paid" || status === "partially_paid")) {
      const total = Number(calculateTotalBreakdown().total);
      const remaining = Math.max(total - previousAmountPaid, 0);
      const EPS = 0.01;

      if (entered - remaining > EPS) {
        errors.paymentReceivedNow = `Payment exceeds the remaining balance. Maximum allowed: ${remaining.toFixed(2)}.`;
      } else if (status === "paid" && remaining - entered > EPS) {
        errors.paymentReceivedNow = `To mark as Paid, the full remaining amount (${remaining.toFixed(2)}) must be entered.`;
      } else if (status === "partially_paid" && remaining - entered <= EPS) {
        errors.paymentReceivedNow = `This covers the full remaining amount. Please select "Paid" instead.`;
      }
    }

    setValidationErrors(errors);

    // One toast listing every problem, e.g. "Deal is required".
    showValidationToast(errors);

    // The generic "Please correct the errors in the form" toast gives no clue
    // which field actually failed once the culprit scrolls out of view (the
    // only two fields that auto-scroll into focus below are issueDate/
    // dueDate) — so scroll straight to whichever field failed, of any kind,
    // and surface its exact message too.
    const firstErrorId = { assignTo: "invoice-field-assignTo", deal: "invoice-field-deal", price: "invoice-field-price", breakdown: "invoice-field-breakdown", paymentReceivedNow: "invoice-field-paymentReceivedNow" };
    const firstErrorKey = Object.keys(errors).find((k) => firstErrorId[k]);
    if (firstErrorKey) {
      setTimeout(() => document.getElementById(firstErrorId[firstErrorKey])?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    }

    if (errors.issueDate) {
      setTimeout(() => issueDateRef.current?.setFocus(), 50);
    } else if (errors.dueDate) {
      setTimeout(() => dueDateRef.current?.setFocus(), 50);
    }

    return Object.keys(errors).length === 0;
  };

  // Calculations
  const calculateAmount = () => {
    return (Number(invoiceData.price) || 0).toFixed(2);
  };

/* ── Calculate Total Breakdown Function ─────────────────────── */
  const calculateTotalBreakdown = () => {
    const price = Number(invoiceData.price) || 0;

    // Discount — applied first, on the original price. Clamped to
    // [0, price] so a stray negative or oversized value (e.g. from
    // existing data saved before this validation existed) can't turn
    // the discount into a surcharge or push the total below zero.
    let discountAmount = 0;
    if (invoiceData.discountType && invoiceData.discountType !== "none") {
      const discountVal = Number(invoiceData.discountValue) || 0;
      if (invoiceData.discountType === "fixed") discountAmount = discountVal;
      else if (invoiceData.discountType === "percentage")
        discountAmount = (price * discountVal) / 100;
      discountAmount = Math.min(Math.max(discountAmount, 0), price);
    }
    const priceAfterDiscount = price - discountAmount;

    // Tax — computed on the discounted price, for any currency
    let taxAmount = 0;
    if (invoiceData.taxType !== "none") {
      const taxVal = Number(invoiceData.tax) || 0;
      if (invoiceData.taxType === "fixed") taxAmount = taxVal;
      else if (invoiceData.taxType === "percentage")
        taxAmount = (priceAfterDiscount * taxVal) / 100;
    }

    const total = priceAfterDiscount + taxAmount;

    // GST split: same state as the client -> CGST + SGST (half each), different state -> IGST.
    // Purely presentational — the saved `tax`/`total` fields stay a single combined amount.
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;
    const gstSplitReady =
      invoiceData.currency === "INR" &&
      taxAmount > 0 &&
      !!companyState &&
      !!invoiceData.clientState;
    const isIntraState = gstSplitReady && companyState === invoiceData.clientState;
    if (gstSplitReady) {
      if (isIntraState) {
        cgstAmount = taxAmount / 2;
        sgstAmount = taxAmount / 2;
      } else {
        igstAmount = taxAmount;
      }
    }

    return {
      price: price.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      total: total.toFixed(2),
      subtotalAfterDiscount: priceAfterDiscount.toFixed(2),
      discountText:
        invoiceData.discountType === "percentage"
          ? `${invoiceData.discountValue}% of ${price.toFixed(2)}`
          : discountAmount.toFixed(2),
      taxText:
        invoiceData.taxType === "percentage"
          ? `${invoiceData.tax}% of ${priceAfterDiscount.toFixed(2)}`
          : taxAmount.toFixed(2),
      gstSplitReady,
      isIntraState,
      cgstAmount: cgstAmount.toFixed(2),
      sgstAmount: sgstAmount.toFixed(2),
      igstAmount: igstAmount.toFixed(2),
    };
  };

  // Save
  const handleSaveInvoice = async () => {
    // The button below has no in-flight/disabled state, so a slow request
    // (this does an exchange-rate lookup for paid/partial statuses) plus an
    // impatient double-click fires two POSTs — guard it here explicitly.
    if (isSaving) return;
    if (!validateInputs()) {
      return; // validateInputs already toasts the specific field error(s)
    }

    const breakdown = calculateTotalBreakdown();

    const toISO = (mmddyyyy) => {
      if (!mmddyyyy) return "";
      const [mm, dd, yyyy] = mmddyyyy.split("/");
      return `${yyyy}-${mm}-${dd}`;
    };

    const invoiceToSave = {
      ...invoiceData,
      issueDate: toISO(invoiceData.issueDate),
      dueDate: toISO(invoiceData.dueDate),
      items: editingInvoice?.items?.some((it) => it.name)
        ? editingInvoice.items
        : selectedDealRequirement?.items?.length > 0
        ? selectedDealRequirement.items.map((it) => ({
            deal: invoiceData.deal,
            price: Number(it.unitPrice || 0),
            amount: Number(it.lineTotal || (Number(it.unitPrice || 0) * (Number(it.quantity) || 1))),
            catalogItem: it.catalogItem?._id || it.catalogItem,
            name: it.name,
            sku: it.sku,
            type: it.type,
            quantity: Number(it.quantity || 1),
            taxRate: Number(it.taxRate || 0),
            discount: Number(it.discount || 0),
            hsnSac: it.hsnSac || "",
            billingUnit: it.billingUnit || "",
          }))
        : [
            {
              deal: invoiceData.deal,
              price: Number(invoiceData.price),
              amount: Number(invoiceData.price),
            },
          ],
      discountValue: Number(invoiceData.discountValue),
      discountType:
        invoiceData.discountType === "none"
          ? "fixed"
          : invoiceData.discountType,
      tax: Number(invoiceData.tax),
      taxType: invoiceData.taxType === "none" ? "fixed" : invoiceData.taxType,
      total: Number(breakdown.total),
      customFields: customFields.filter((f) => f.label.trim()),
      breakdown: filledBreakdown.map((r) => ({
        label: r.label.trim(),
        amount: Number(r.amount),
        hsnSac: (r.hsnSac || "").trim(),
        quantity: String(r.quantity ?? "").trim() === "" ? null : Number(r.quantity),
      })),
      quantityLabel,
    };

    // Freeze the preferred-currency conversion at save time — for the invoice
    // total always, and (when paid/partially_paid) for the CUMULATIVE amount
    // actually collected so far (previous + this payment) — so the UI never
    // has to re-fetch a live rate, which fluctuates, just to render a number
    // that already happened. Skipped once already saved as Paid, since total
    // and payment are locked and there's nothing left to (re)freeze.
    if (editingInvoice?.status !== "paid") {
      const total = Number(breakdown.total);
      let newAmountPaid = null;

      if (isPaidFamily) {
        const payment = Number(paymentReceivedNow) || 0;
        const maxAllowed = Math.max(total - previousAmountPaid, 0);

        if (payment > maxAllowed) {
          toast.error(`Payment exceeds invoice total. Maximum you can enter now: ${maxAllowed.toFixed(2)}`);
          return;
        }

        newAmountPaid = previousAmountPaid + payment;
        invoiceToSave.paymentReceivedNow = payment;
      }

      const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
      const userCurrency = storedUser?.currency || "USD";
      try {
        let rate = 1;
        if (invoiceData.currency !== userCurrency) {
          const rateRes = await axios.get(
            `https://open.er-api.com/v6/latest/${invoiceData.currency}`
          );
          rate = rateRes.data?.rates?.[userCurrency] || 1;
        }
        invoiceToSave.preferredCurrency = userCurrency;
        invoiceToSave.totalPreferredCurrencyValue = parseFloat((total * rate).toFixed(2));
        if (newAmountPaid !== null) {
          invoiceToSave.preferredCurrencyValue = parseFloat((newAmountPaid * rate).toFixed(2));
        }
      } catch {
        // proceed without frozen rate(s) — backend will leave them null/unset
      }
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem("token");
      let response;
      if (editingInvoice) {
        response = await axios.put(
          `${API_URL}/invoices/updateInvoice/${editingInvoice._id}`,
          invoiceToSave,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Invoice updated successfully!");
      //  Move Deal to Closed Won if status changed to paid
      if (
        editingInvoice.status !== "paid" &&
        invoiceData.status === "paid"
      ) {
        const dealId = editingInvoice.items?.[0]?.deal?._id;

        if (dealId) {
          await axios.patch(
            `${API_URL}/deals/update-deal/${dealId}`,
            { stage: "Closed Won" },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        }
      }
  
      } else {
        response = await axios.post(
          `${API_URL}/invoices/createinvoice`,
          invoiceToSave,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Invoice created successfully!");
      }

      if (response.status === 200 || response.status === 201) {
        clearDraft();
        closeModal();
        if (onInvoiceSaved) onInvoiceSaved();
      } else {
        toast.error("Failed to save invoice.");
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to save invoice.");
    } finally {
      setIsSaving(false);
    }
  };

  const PAID_FAMILY = ["paid", "partially_paid"];
  const isPaidFamily = PAID_FAMILY.includes(invoiceData.status);
  // Amount already collected before this save — carries over between paid/partially_paid
  const previousAmountPaid =
    editingInvoice && PAID_FAMILY.includes(editingInvoice.status)
      ? Number(editingInvoice.amountPaid) || 0
      : 0;

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) closeKeepingDraft(); }}>
      <DialogContent
        className="w-[95vw] md:w-full md:min-w-[800px] lg:min-w-[1000px] max-w-4xl p-0 overflow-hidden rounded-lg shadow-xl"
        onPointerDownOutside={handleOutsidePointerDown}
        onFocusOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => { e.preventDefault(); setConfirmCloseOpen(true); }}
      >
        <DialogHeader className="bg-gray-50  text-black p-6">
          <DialogTitle className="text-xl font-semibold">
            {editingInvoice ? "Edit Invoice" : "Create New Invoice"}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[80vh] modal-scroll">
          {draftRestored && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
              <span>Restored your unsaved draft.</span>
              <button type="button" onClick={handleDiscardDraft} className="font-medium underline hover:text-amber-900">
                Discard draft
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6 items-stretch">
            {/* Left Column */}
            <div>
              <div className="h-full bg-white p-5 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-slate-700 mb-4 flex items-center">
                  <svg
                    className="w-5 h-5 mr-2 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    ></path>
                  </svg>
                  Basic Information
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Invoice Type
                    </label>
                    <select
                      name="invoiceType"
                      value={invoiceData.invoiceType}
                      onChange={handleChange}
                      disabled={invoiceData.status === "paid"}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      {invoiceTypesFor(invoiceData.status).map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                      {/* New invoice: picking this also sets the status to Paid */}
                      {!editingInvoice && invoiceData.status === "unpaid" && (
                        <option value="Service Invoice">Service Invoice</option>
                      )}
                    </select>
                    {invoiceData.status === "paid" && (
                      <p className="mt-1 text-xs text-gray-500">
                        A Service Invoice is always Paid.
                        {editingInvoice?.status !== "paid" && " To choose another type, change the status first."}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Assign To (Sales User) *
                    </label>
                    <select
                      id="invoice-field-assignTo"
                      name="assignTo"
                      value={invoiceData.assignTo}
                      onChange={handleChange}
                      className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                        validationErrors.assignTo
                          ? "border-red-500"
                          : "border-gray-300"
                      }`}
                      disabled={
                        editingInvoice &&
                        localStorage.getItem("role")?.toLowerCase() === "sales"
                      }
                    >
                      <option value="">Select Sales User</option>
                      {isAdminUser &&
                        currentUser._id &&
                        !salesUsers.some((u) => u._id === currentUser._id) && (
                          <option value={currentUser._id}>{adminLabel} (You)</option>
                        )}
                      {salesUsers.map((user) => (
                        <option key={user._id} value={user._id}>
                          {user.firstName} {user.lastName}
                        </option>
                      ))}
                    </select>

                    {validationErrors.assignTo && (
                      <p className="mt-1 text-sm text-red-600">
                        {validationErrors.assignTo}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Issue Date *
                      </label>
                      <DatePicker
                        ref={issueDateRef}
                        selected={issueDateObj}
                        onChange={handleIssueDateChange}
                        minDate={new Date()}
                        dateFormat="MM/dd/yyyy"
                        placeholderText="mm/dd/yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        isClearable
                        wrapperClassName="w-full"
                        className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                          validationErrors.issueDate
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                      />
                      {validationErrors.issueDate && (
                        <p className="mt-1 text-sm text-red-600">
                          {validationErrors.issueDate}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Due Date *
                      </label>
                      <DatePicker
                        ref={dueDateRef}
                        selected={dueDateObj}
                        onChange={handleDueDateChange}
                        minDate={issueDateObj || new Date()}
                        dateFormat="MM/dd/yyyy"
                        placeholderText="mm/dd/yyyy"
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        isClearable
                        wrapperClassName="w-full"
                        className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                          validationErrors.dueDate
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                      />
                      {validationErrors.dueDate && (
                        <p className="mt-1 text-sm text-red-600">
                          {validationErrors.dueDate}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      name="status"
                      value={invoiceData.status}
                      onChange={handleChange}
                      disabled={editingInvoice?.status === "paid"}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                      <option value="partially_paid">Partially Paid</option>
                    </select>
                    {editingInvoice?.status === "paid" && (
                      <p className="mt-1 text-xs text-gray-500">
                        This invoice is marked Paid and its status can no longer be changed.
                      </p>
                    )}
                  </div>

                  {isPaidFamily && editingInvoice?.status !== "paid" && (() => {
                    const total = Number(calculateTotalBreakdown().total);
                    const maxAllowed = Math.max(total - previousAmountPaid, 0);
                    const entered = Number(paymentReceivedNow) || 0;
                    const exceeds = entered > maxAllowed;

                    return (
                      <div>
                        {previousAmountPaid > 0 && (
                          <p className="text-sm text-gray-600 mb-1">
                            Already Received:{" "}
                            <span className="font-semibold text-green-700">
                              {invoiceData.currency} {previousAmountPaid.toFixed(2)}
                            </span>
                          </p>
                        )}
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Amount Received Now *
                        </label>
                        <input
                          id="invoice-field-paymentReceivedNow"
                          type="number"
                          min="0"
                          step="0.01"
                          value={paymentReceivedNow}
                          onChange={(e) => setPaymentReceivedNow(e.target.value)}
                          placeholder={`Max ${maxAllowed.toFixed(2)}`}
                          className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                            exceeds || validationErrors.paymentReceivedNow ? "border-red-500" : "border-gray-300"
                          }`}
                        />
                        {exceeds && (
                          <p className="mt-1 text-sm text-red-600">
                            Payment exceeds invoice total. Maximum you can enter now: {maxAllowed.toFixed(2)}
                          </p>
                        )}
                        {!exceeds && validationErrors.paymentReceivedNow && (
                          <p className="mt-1 text-sm text-red-600">
                            {validationErrors.paymentReceivedNow}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div>
              <div className="h-full bg-white p-5 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-slate-700 mb-4 flex items-center">
                  <svg
                    className="w-5 h-5 mr-2 text-green-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                    ></path>
                  </svg>
                  Deal Information
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Select Deal *
                    </label>
                    {presetDeal ? (
                      <div id="invoice-field-deal" className="w-full p-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-700">
                        {presetDeal.dealName}
                      </div>
                    ) : (
                      <>
                        <select
                          id="invoice-field-deal"
                          name="deal"
                          value={invoiceData.deal}
                          onChange={handleChange}
                          className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                            validationErrors.deal
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="">Select a Deal</option>
                          {deals.filter((deal) =>
  deal.stage !== "Closed Lost" || deal.lossReason === ""
)
.map((deal) => (
                            <option key={deal._id} value={deal._id}>
                              {deal.dealName}
                            </option>
                          ))}
                        </select>
                        {validationErrors.deal && (
                          <p className="mt-1 text-sm text-red-600">
                            {validationErrors.deal}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-gray-500">
                          Choosing a deal autofills price, client name, email, phone, address, state and assignee — you can still edit them.
                        </p>
                      </>
                    )}
                  </div>

                  {selectedDealRequirement && (
                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm font-medium text-blue-800 mb-2 flex items-center">
                        <svg
                          className="w-4 h-4 mr-1"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          ></path>
                        </svg>
                        Deal Information:
                      </p>
                      <div className="bg-white p-3 rounded-md border border-blue-100 space-y-2">
                        <p className="text-sm text-blue-700">
                          <span className="font-semibold">Requirement:</span>{" "}
                          {selectedDealRequirement.requirement}
                        </p>
                        <p className="text-sm text-green-700">
                          <span className="font-semibold">Value:</span> {" "}
                          {selectedDealRequirement.value}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Price *
                      </label>
                      <input
                        id="invoice-field-price"
                        type="number"
                        name="price"
                        min="0"
                        max={MAX_INVOICE_PRICE}
                        step="0.01"
                        value={invoiceData.price}
                        onChange={handleChange}
                        className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                          validationErrors.price
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                      />
                      {validationErrors.price && (
                        <p className="mt-1 text-sm text-red-600">
                          {validationErrors.price}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Amount
                      </label>
                      <div className="w-full p-3 bg-gray-100 border border-gray-300 rounded-lg font-medium break-words">
                        {invoiceData.currency}: {calculateAmount()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Item Breakdown — optional. Splits the price above into named parts
              (e.g. Frontend / Backend / SEO); leave it empty for a normal single-total invoice. */}
          <div id="invoice-field-breakdown" className="bg-white p-5 rounded-lg shadow-sm border border-gray-200 mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-slate-700">Item Breakdown (optional)</h3>
              <button
                type="button"
                onClick={handleAddBreakdownRow}
                className="flex items-center text-sm text-blue-600 hover:text-blue-800 transition"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                </svg>
                Add Item
              </button>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Split the price into parts (for example Frontend, Backend, SEO). The items must add up to the price. Leave empty to keep a single total.
            </p>

            {breakdown.length === 0 ? (
              <p className="text-sm text-gray-400">No breakdown added.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <label htmlFor="invoice-quantity-label">Quantity column shows:</label>
                  <select
                    id="invoice-quantity-label"
                    value={quantityLabel}
                    onChange={(e) => setQuantityLabel(e.target.value)}
                    className="p-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  >
                    <option value="Hours">Hours</option>
                    <option value="Days">Days</option>
                    <option value="Months">Months</option>
                    <option value="Qty">Qty</option>
                  </select>
                </div>
                {breakdown.map((row, index) => (
                  <div key={index} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => handleBreakdownChange(index, "label", e.target.value)}
                      placeholder="name"
                      className="w-full sm:flex-1 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.hsnSac ?? ""}
                      onChange={(e) => handleBreakdownChange(index, "hsnSac", e.target.value)}
                      placeholder="HSN/SAC"
                      className="w-full sm:w-28 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={row.quantity ?? ""}
                      onChange={(e) => handleBreakdownChange(index, "quantity", e.target.value)}
                      placeholder={quantityLabel}
                      className="w-full sm:w-24 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={row.amount}
                      onChange={(e) => handleBreakdownChange(index, "amount", e.target.value)}
                      placeholder="Amount"
                      className="w-full sm:w-36 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveBreakdownRow(index)}
                      className="p-2.5 text-red-500 hover:text-red-700 transition self-end sm:self-auto"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                      </svg>
                    </button>
                  </div>
                ))}

                {(() => {
                  const priceNum = Number(invoiceData.price) || 0;
                  const remaining = priceNum - breakdownSum;
                  const matches = Math.abs(remaining) <= 0.01;
                  return (
                    <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-gray-200 text-sm">
                      <span className="text-gray-700">
                        Items total: <span className="font-semibold">{invoiceData.currency} {breakdownSum.toFixed(2)}</span>
                        {" "}of <span className="font-semibold">{invoiceData.currency} {priceNum.toFixed(2)}</span>
                      </span>
                      <span className={matches ? "text-green-600 font-medium" : "text-amber-600 font-medium"}>
                        {matches
                          ? "Matches the price"
                          : remaining > 0
                          ? `${remaining.toFixed(2)} still to allocate`
                          : `${Math.abs(remaining).toFixed(2)} over the price`}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}
            {validationErrors.breakdown && (
              <p className="mt-2 text-sm text-red-600">{validationErrors.breakdown}</p>
            )}
          </div>

          {/* Billing Details — varies by country/client, so kept optional. Full-width,
              like Financial Details below, rather than squeezed into one column —
              it doesn't pair evenly in height with either Basic Information or
              Deal Information. */}
          <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200 mb-6">
            <h3 className="text-slate-700 mb-4 flex items-center">
              <svg
                className="w-5 h-5 mr-2 text-purple-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                ></path>
              </svg>
              Billing Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client Name
                </label>
                <input
                  type="text"
                  name="clientName"
                  value={invoiceData.clientName}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client Email
                </label>
                <input
                  type="email"
                  name="clientEmail"
                  value={invoiceData.clientEmail}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Client Phone
                </label>
                <input
                  type="text"
                  name="clientPhone"
                  value={invoiceData.clientPhone}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Billing Address
                </label>
                <textarea
                  name="billingAddress"
                  rows="4"
                  value={invoiceData.billingAddress}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none min-h-[100px]"
                  placeholder="Defaults to the deal's address"
                />
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client Tax ID
                  </label>
                  <input
                    type="text"
                    name="clientTaxId"
                    value={invoiceData.clientTaxId}
                    onChange={handleChange}
                    className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                      validationErrors.clientTaxId
                        ? "border-red-500"
                        : "border-gray-300"
                    }`}
                    placeholder="e.g. GSTIN, VAT No."
                  />
                  {validationErrors.clientTaxId && (
                    <p className="mt-1 text-sm text-red-600">
                      {validationErrors.clientTaxId}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    PO Number
                  </label>
                  <input
                    type="text"
                    name="poNumber"
                    value={invoiceData.poNumber}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
                {invoiceData.currency === "INR" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Your State (GST)
                      </label>
                      <div className="w-full p-3 bg-gray-100 border border-gray-300 rounded-lg text-sm text-gray-700">
                        {companyState || "Not set"}
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        Set in Settings &gt; Business Details.
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Client State (GST)
                      </label>
                      <select
                        name="clientState"
                        value={invoiceData.clientState}
                        onChange={handleChange}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      >
                        <option value="">Select State</option>
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Financial Details */}
          <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200 mb-6">
            <h3 className="text-slate-700 mb-4 flex items-center">
              <svg
                className="w-5 h-5 mr-2 text-purple-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                ></path>
              </svg>
              Financial Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tax Type
                </label>
                <select
                  name="taxType"
                  value={invoiceData.taxType || "none"}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                >
                  <option value="none">Zero Tax</option>
                  <option value="fixed">Fixed Amount</option>
                  <option value="percentage">Percentage</option>
                </select>
              </div>

              {invoiceData.taxType === "fixed" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tax Amount
                  </label>
                  <input
                    type="number"
                    name="tax"
                    min="0"
                    step="0.01"
                    value={invoiceData.tax}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    placeholder="Enter fixed tax amount"
                  />
                </div>
              )}

              {invoiceData.taxType === "percentage" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {invoiceData.currency === "INR" ? "GST Rate" : "Tax %"}
                  </label>
                  {invoiceData.currency === "INR" ? (
                    <select
                      name="tax"
                      value={invoiceData.tax}
                      onChange={handleChange}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    >
                      {GST_SLABS.map((rate) => (
                        <option key={rate} value={rate}>{rate}%</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      name="tax"
                      min="0"
                      max="100"
                      step="0.01"
                      value={invoiceData.tax}
                      onChange={handleChange}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      placeholder="Enter tax %"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Discount Type
                </label>
                <select
                  name="discountType"
                  value={invoiceData.discountType}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                >
                  <option value="none">No Discount</option>
                  <option value="fixed">Fixed Amount</option>
                  <option value="percentage">Percentage</option>
                </select>
              </div>

              {invoiceData.discountType !== "none" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Discount Value
                  </label>
                  <input
                    type="number"
                    name="discountValue"
                    min="0"
                    step="0.01"
                    value={invoiceData.discountValue}
                    onChange={handleChange}
                    className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                      validationErrors.discountValue
                        ? "border-red-500"
                        : "border-gray-300"
                    }`}
                  />
                  {validationErrors.discountValue && (
                    <p className="mt-1 text-sm text-red-600">
                      {validationErrors.discountValue}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <span className="text-lg font-semibold text-gray-800 shrink-0">
                Total Amount:
              </span>
              {(() => {
                const breakdown = calculateTotalBreakdown();
                return (
                  <div className="space-y-1 w-full sm:w-auto sm:min-w-[260px]">
                    <div className="flex justify-between gap-4 text-gray-700 text-sm">
                      <span className="shrink-0">Price:</span>
                      <span className="font-medium text-right break-all">{invoiceData.currency} {breakdown.price}</span>
                    </div>

                    {invoiceData.taxType !== "none" &&
                      (breakdown.gstSplitReady ? (
                        breakdown.isIntraState ? (
                          <>
                            <div className="flex justify-between text-gray-700">
                              <span>
                                CGST
                                {invoiceData.taxType === "percentage"
                                  ? ` (${invoiceData.tax / 2}%)`
                                  : ""}
                                :
                              </span>
                              <span>{invoiceData.currency} {breakdown.cgstAmount}</span>
                            </div>
                            <div className="flex justify-between text-gray-700">
                              <span>
                                SGST
                                {invoiceData.taxType === "percentage"
                                  ? ` (${invoiceData.tax / 2}%)`
                                  : ""}
                                :
                              </span>
                              <span>{invoiceData.currency} {breakdown.sgstAmount}</span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-gray-700">
                            <span>
                              IGST
                              {invoiceData.taxType === "percentage" ? ` (${invoiceData.tax}%)` : ""}
                              :
                            </span>
                            <span>{invoiceData.currency} {breakdown.igstAmount}</span>
                          </div>
                        )
                      ) : (
                        <>
                          <div className="flex justify-between text-gray-700">
                            <span>Tax:</span>
                            <span>
                              {breakdown.taxText} = {invoiceData.currency} {breakdown.taxAmount}
                            </span>
                          </div>
                          {invoiceData.currency === "INR" && (
                            <p className="text-xs text-amber-600">
                              Select both states above to see the CGST/SGST/IGST split.
                            </p>
                          )}
                        </>
                      ))}

                    {invoiceData.discountType !== "none" && (
                      <div className="flex justify-between gap-4 text-gray-700 text-sm">
                        <span className="shrink-0">Discount:</span>
                        <span className="font-medium text-right break-all">
                          {breakdown.discountText} = {invoiceData.currency} {" "}
                          {breakdown.discountAmount}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-4 font-bold text-blue-600 text-base border-t border-gray-100 pt-1 mt-1">
                      <span className="shrink-0">Total:</span>
                      <span className="text-right break-all">{invoiceData.currency} {breakdown.total}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Custom Fields — for anything the fixed form doesn't cover (varies by country/client) */}
          <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-slate-700">Custom Fields</h3>
              <button
                type="button"
                onClick={handleAddCustomField}
                className="flex items-center text-sm text-blue-600 hover:text-blue-800 transition"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                </svg>
                Add Field
              </button>
            </div>

            {customFields.length === 0 ? (
              <p className="text-sm text-gray-400">No custom fields added.</p>
            ) : (
              <div className="space-y-3">
                {customFields.map((field, index) => (
                  <div key={index} className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2 border-b sm:border-b-0 pb-3 sm:pb-0">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => handleCustomFieldChange(index, "label", e.target.value)}
                      placeholder="Field name"
                      className="w-full sm:w-1/3 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <select
                      value={field.type}
                      onChange={(e) => handleCustomFieldChange(index, "type", e.target.value)}
                      className="w-full sm:w-28 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                    </select>
                    <input
                      type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                      value={field.value}
                      onChange={(e) => handleCustomFieldChange(index, "value", e.target.value)}
                      placeholder="Value"
                      className="w-full sm:flex-1 p-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomField(index)}
                      className="p-2.5 text-red-500 hover:text-red-700 transition"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
            {validationErrors.customFields && (
              <p className="mt-2 text-sm text-red-600">{validationErrors.customFields}</p>
            )}
          </div>

          {/* Notes */}
          <div className="mb-6">
            {!isNoteVisible ? (
              <button
                className="flex items-center text-blue-600 hover:text-blue-800 transition"
                onClick={handleAddNoteClick}
              >
                <svg
                  className="w-5 h-5 mr-1"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                  ></path>
                </svg>
                Add Note
              </button>
            ) : (
              <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200">
                <div className="flex justify-between items-center mb-3">
                  <label className="block text-sm font-medium text-gray-700 flex items-center">
                    <svg
                      className="w-4 h-4 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      ></path>
                    </svg>
                    Notes
                  </label>
                  <button
                    className="text-red-500 hover:text-red-700 text-sm flex items-center transition"
                    onClick={handleRemoveNoteClick}
                  >
                    <svg
                      className="w-4 h-4 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      ></path>
                    </svg>
                    Remove
                  </button>
                </div>
                <textarea
                  rows="3"
                  value={note}
                  onChange={handleNoteChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  placeholder="Add additional notes..."
                ></textarea>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4">
            <button
              className="px-5 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 transition w-full sm:w-auto"
              type="button"
              onClick={closeModal}
            >
              Cancel
            </button>
            <button
              className="px-5 py-3 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition flex items-center justify-center w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
              type="button"
              onClick={handleSaveInvoice}
              disabled={isSaving}
            >
              <svg
                className="w-4 h-4 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                ></path>
              </svg>
              {isSaving ? "Saving…" : editingInvoice ? "Update Invoice" : "Create Invoice"}
            </button>
          </div>
        </div>

      </DialogContent>
    </Dialog>

    <Dialog open={confirmCloseOpen} onOpenChange={setConfirmCloseOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close this form?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600">
          Your entered details are saved as a draft and will be restored the next time you open this form.
        </p>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" onClick={() => setConfirmCloseOpen(false)} className="px-4 py-2 border rounded-md text-sm hover:bg-gray-50">
            Keep editing
          </button>
          <button type="button" onClick={discardDraftAndClose} className="px-4 py-2 border border-red-200 text-red-600 rounded-md text-sm hover:bg-red-50">
            Discard &amp; close
          </button>
          <button type="button" onClick={closeKeepingDraft} className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700">
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default InvoiceModal; 
