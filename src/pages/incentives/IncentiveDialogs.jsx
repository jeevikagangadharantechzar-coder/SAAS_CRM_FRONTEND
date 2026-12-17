// Dialogs for people with the "incentives" permission (Admin, Finance, ...):
//   ChangeStageDialog  — move to Pending / Paid / On Hold / Rejected
//                        (Paid asks for method + pay date; ref + notes optional)
//   BulkPayDialog      — mark many pending incentives paid with one payment
//   EditAmountDialog   — change the % or the amount (not while Paid)
//   InvoicePercentDialog — another % for one invoice of a manager's month (not while Paid)
//   EditPaymentDialog  — fix the payment details of a Paid incentive
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import {
  INCENTIVE_STATUS, MANUAL_STATUSES, PAYMENT_METHODS, incentiveApi, money, announceIncentiveChange, personName, taxText,
} from "./incentiveUtils";
import InactiveBadge from "./InactiveBadge";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const toInputDate = (v) => {
  if (!v) return today();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? today() : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Midday local time → the same calendar day in every timezone
const dateForApi = (ymd) => new Date(`${ymd}T12:00:00`).toISOString();

const field = "w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
const labelCls = "text-sm font-medium text-gray-700";

function Summary({ incentive }) {
  if (!incentive) return null;
  return (
    <div className="rounded-lg border bg-gray-50 p-3 text-sm flex justify-between gap-3">
      <div className="min-w-0">
        <div className="font-medium text-gray-800 truncate">{personName(incentive.salesPerson)}<InactiveBadge user={incentive.salesPerson} /></div>
        <div className="text-xs text-gray-500 truncate">
          {incentive.about || `Invoice #${incentive.invoiceNumber}${incentive.dealName ? ` · ${incentive.dealName}` : ""}`}
        </div>
      </div>
      <div className="text-right whitespace-nowrap">
        <div className="font-semibold text-green-600">{money(incentive.tenantCurrency, incentive.tenantAmount)}</div>
        <div className="text-xs text-gray-500">{incentive.percentLabel || `${incentive.percentage}%`}</div>
      </div>
    </div>
  );
}

function PaymentFields({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={labelCls}>
          Payment method <span className="text-red-500">*</span>
          <select value={value.method} onChange={set("method")} className={`${field} bg-white`}>
            <option value="">Select method</option>
            {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
        <label className={labelCls}>
          Pay date <span className="text-red-500">*</span>
          <input type="date" value={value.paidOn} max={today()} onChange={set("paidOn")} className={field} />
        </label>
      </div>
      {value.method === "other" && (
        <label className={`${labelCls} block`}>
          Payment method name <span className="text-gray-400 font-normal">(optional)</span>
          <input value={value.otherName || ""} onChange={set("otherName")} maxLength={50} placeholder="e.g. Gift card, Wallet" className={field} />
        </label>
      )}
      <label className={`${labelCls} block`}>
        Reference no. <span className="text-gray-400 font-normal">(optional — cheque no., UTR, transaction ID)</span>
        <input value={value.reference} onChange={set("reference")} maxLength={500} className={field} />
      </label>
      <label className={`${labelCls} block`}>
        Notes <span className="text-gray-400 font-normal">(optional)</span>
        <textarea value={value.notes} onChange={set("notes")} rows={2} maxLength={500} className={field} />
      </label>
    </div>
  );
}

/** `basePath` "/managers" = a manager's month instead of a sales person's incentive. */
export function ChangeStageDialog({ incentive, open, onClose, onDone, initialStatus, basePath = "" }) {
  const options = MANUAL_STATUSES.filter((s) => s !== incentive?.status);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState({ method: "", paidOn: today(), reference: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStatus(initialStatus && options.includes(initialStatus) ? initialStatus : options.includes("paid") ? "paid" : options[0] || "");
      setNote("");
      setPayment({ method: "", otherName: "", paidOn: today(), reference: "", notes: "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, incentive?._id]);

  const save = async () => {
    if (!status) return;
    if (status === "paid" && !payment.method) return toast.error("Choose a payment method");
    if (status === "paid" && !payment.paidOn) return toast.error("Choose the pay date");
    setSaving(true);
    try {
      const body = { status, note };
      if (status === "paid") body.payment = { ...payment, paidOn: dateForApi(payment.paidOn) };
      const updated = await incentiveApi("patch", `${basePath}/${incentive._id}/status`, body);
      toast.success(`Incentive moved to ${INCENTIVE_STATUS[status].label}`);
      announceIncentiveChange(incentive._id);
      onDone?.(updated);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not change the stage");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change incentive stage</DialogTitle>
          <DialogDescription>
            Currently <b>{INCENTIVE_STATUS[incentive?.status]?.label}</b>
            {incentive?.status === "paid" ? " — moving it out of Paid clears the payment details (they stay in the history)." : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Summary incentive={incentive} />
          <div>
            <div className={labelCls}>New stage</div>
            <div className="flex flex-wrap gap-2 mt-2">
              {options.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition ${
                    status === s ? `${INCENTIVE_STATUS[s].badge} border-transparent ring-2 ring-offset-1 ring-blue-400` : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {INCENTIVE_STATUS[s].label}
                </button>
              ))}
            </div>
          </div>

          {status === "paid" ? (
            <PaymentFields value={payment} onChange={setPayment} />
          ) : (
            <label className={`${labelCls} block`}>
              {status === "rejected" ? "Reason" : status === "on_hold" ? "Reason for hold" : "Note"}{" "}
              <span className="text-gray-400 font-normal">(optional{status === "rejected" || status === "on_hold" ? ` — the ${incentive?.who || "sales person"} sees it` : ""})</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={field} />
            </label>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !status} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? "Saving..." : status === "paid" ? "Mark as paid" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BulkPayDialog({ incentives, open, onClose, onDone }) {
  const [payment, setPayment] = useState({ method: "", paidOn: today(), reference: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setPayment({ method: "", otherName: "", paidOn: today(), reference: "", notes: "" });
  }, [open]);

  const cur = incentives[0]?.tenantCurrency;
  const total = incentives.reduce((s, r) => s + (Number(r.tenantAmount) || 0), 0);
  // What each person gets in this payment
  const people = new Map();
  incentives.forEach((r) => {
    const k = String(r.salesPerson?._id);
    const p = people.get(k) || { name: personName(r.salesPerson), count: 0, amount: 0 };
    p.count += 1;
    p.amount += Number(r.tenantAmount) || 0;
    people.set(k, p);
  });

  const save = async () => {
    if (!payment.method) return toast.error("Choose a payment method");
    if (!payment.paidOn) return toast.error("Choose the pay date");
    setSaving(true);
    try {
      const res = await incentiveApi("patch", "/bulk/pay", {
        ids: incentives.map((r) => r._id),
        payment: { ...payment, paidOn: dateForApi(payment.paidOn) },
      });
      if (res.paidCount > 0) toast.success(`${res.paidCount} incentive${res.paidCount !== 1 ? "s" : ""} marked as paid`);
      if (res.skipped?.length) {
        const names = res.skipped.slice(0, 5).map((s) => `${s.invoiceNumber ? `#${s.invoiceNumber}` : "One incentive"} (${s.reason})`).join(", ");
        toast.warn(`${res.skipped.length} not paid: ${names}${res.skipped.length > 5 ? " and more" : ""}`);
      }
      announceIncentiveChange();
      onDone?.(res);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not mark them as paid");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mark {incentives.length} incentive{incentives.length !== 1 ? "s" : ""} as paid</DialogTitle>
          <DialogDescription>The same payment method and date are saved on all of them.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border bg-gray-50 text-sm">
            <ul className="max-h-40 overflow-y-auto divide-y divide-gray-200 px-3">
              {[...people.entries()].map(([k, p]) => (
                <li key={k} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-gray-700">{p.name} <span className="text-gray-400">({p.count})</span></span>
                  <span className="font-medium text-gray-800 whitespace-nowrap">{money(cur, p.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between gap-3 px-3 py-2 border-t font-semibold">
              <span>Total</span>
              <span className="text-green-600 whitespace-nowrap">{money(cur, total)}</span>
            </div>
          </div>
          <PaymentFields value={payment} onChange={setPayment} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? "Saving..." : "Mark all as paid"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditAmountDialog({ incentive, open, onClose, onDone }) {
  const [mode, setMode] = useState("percentage");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const tBase = Number(incentive?.tenantBaseAmount) || 0;

  useEffect(() => {
    if (open) { setMode("percentage"); setValue(String(incentive?.percentage ?? "")); setNote(""); }
  }, [open, incentive?._id, incentive?.percentage]);

  const n = Number(value);
  const valid = value !== "" && Number.isFinite(n) && n >= 0 && (mode === "percentage" ? n <= 100 : n <= tBase);
  const preview = !valid ? null : mode === "percentage" ? (tBase * n) / 100 : n;
  const previewPct = !valid ? null : mode === "percentage" ? n : tBase > 0 ? (n / tBase) * 100 : 0;

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const body = { note, ...(mode === "percentage" ? { percentage: n } : { tenantAmount: n }) };
      const updated = await incentiveApi("patch", `/${incentive._id}/amount`, body);
      toast.success("Incentive updated");
      announceIncentiveChange(incentive._id);
      onDone?.(updated);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update the incentive");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change incentive amount</DialogTitle>
          <DialogDescription>
            Invoice amount {money(incentive?.tenantCurrency, tBase)} ({taxText(incentive)}). Only this incentive changes — the sales person's % in Users &amp; Roles stays the same.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="inline-flex rounded-lg border p-0.5 bg-gray-50">
            {[["percentage", "Percentage"], ["amount", "Amount"]].map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => { setMode(k); setValue(k === "percentage" ? String(incentive?.percentage ?? "") : String(incentive?.tenantAmount ?? "")); }}
                className={`px-3 py-1 text-sm rounded-md ${mode === k ? "bg-white shadow text-gray-900" : "text-gray-500"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <label className={`${labelCls} block`}>
            {mode === "percentage" ? "Percentage (0 – 100)" : `Amount (${incentive?.tenantCurrency || ""})`}
            <input type="number" min="0" step="0.01" max={mode === "percentage" ? 100 : tBase} value={value}
              onChange={(e) => setValue(e.target.value)} className={field} />
          </label>
          {valid && (
            <p className="text-sm text-gray-600">
              New incentive: <b className="text-green-600">{money(incentive?.tenantCurrency, preview)}</b> ({Math.round(previewPct * 100) / 100}%)
            </p>
          )}
          {!valid && value !== "" && (
            <p className="text-sm text-red-600">{mode === "percentage" ? "Enter 0 to 100" : "Can't be more than the invoice amount"}</p>
          )}
          <label className={`${labelCls} block`}>
            Reason <span className="text-gray-400 font-normal">(optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={field} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !valid} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** `month` = the manager's month, `line` = the invoice in it. */
export function InvoicePercentDialog({ month, line, onClose, onDone }) {
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (line) { setValue(String(line.percentage)); setNote(""); }
  }, [line]);

  const n = Number(value);
  const valid = value !== "" && Number.isFinite(n) && n >= 0 && n <= 100;
  const amount = valid && line ? Math.round(line.baseAmount * n) / 100 : 0;

  const save = async () => {
    setSaving(true);
    try {
      const updated = await incentiveApi("patch", `/managers/${month._id}/invoices/${line.invoice}/percent`, { percentage: n, note });
      toast.success(`Invoice #${line.invoiceNumber} is now ${n}%`);
      announceIncentiveChange(month._id);
      onDone?.(updated);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not change the %");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!line} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change % for invoice #{line?.invoiceNumber}</DialogTitle>
          <DialogDescription>Only this invoice changes. The manager's other invoices and the sales person's incentive stay the same.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border bg-gray-50 p-3 text-sm flex justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium text-gray-800 truncate">{line?.memberName || "-"}</div>
              <div className="text-xs text-gray-500 truncate">{line?.dealName}</div>
            </div>
            <div className="text-right whitespace-nowrap">
              <div className="font-semibold text-gray-800">{money(month.currency, line?.baseAmount)}</div>
              <div className="text-xs text-gray-500">without tax</div>
            </div>
          </div>
          <label className={`${labelCls} block`}>
            Percentage (0 – 100)
            <input type="number" min="0" max="100" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} className={field} />
          </label>
          {valid ? (
            <p className="text-sm text-gray-600">
              Incentive from this invoice: <b className="text-green-600">{money(month.currency, amount)}</b>
              {line && n !== line.percentage && <span className="text-gray-400"> (now {money(month.currency, line.amount)})</span>}
            </p>
          ) : value !== "" && <p className="text-sm text-red-600">Enter 0 to 100</p>}
          <label className={`${labelCls} block`}>
            Note <span className="text-gray-400 font-normal">(optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={field} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !valid || n === line?.percentage} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditPaymentDialog({ incentive, open, onClose, onDone, basePath = "" }) {
  const [payment, setPayment] = useState({ method: "", paidOn: today(), reference: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const p = incentive?.payment || {};
      setPayment({ method: p.method || "", otherName: p.otherName || "", paidOn: toInputDate(p.paidOn), reference: p.reference || "", notes: p.notes || "" });
    }
  }, [open, incentive?._id, incentive?.payment]);

  const save = async () => {
    if (!payment.method) return toast.error("Choose a payment method");
    if (!payment.paidOn) return toast.error("Choose the pay date");
    setSaving(true);
    try {
      const updated = await incentiveApi("patch", `${basePath}/${incentive._id}/payment`, { ...payment, paidOn: dateForApi(payment.paidOn) });
      toast.success("Payment details updated");
      announceIncentiveChange(incentive._id);
      onDone?.(updated);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update the payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit payment details</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Summary incentive={incentive} />
          <PaymentFields value={payment} onChange={setPayment} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
