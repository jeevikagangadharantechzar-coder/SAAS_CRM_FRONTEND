import { useEffect, useState } from "react";
import axios from "axios";
import { Loader2, Send, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";

// "Send to Email" confirmation: who gets the invoice before it is sent.
//   To  — the client email (editable; several allowed, comma separated)
//   CC  — many emails as chips; remembered on the invoice for the next send
// onSend({ toEmail, ccEmails }) does the real send; nothing is sent on Cancel.
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const splitEmails = (v) => String(v || "").split(/[,;\s]+/).map((e) => e.trim()).filter(Boolean);

const SendInvoiceEmailModal = ({ invoiceId, onClose, onSend }) => {
  const API_URL = import.meta.env.VITE_API_URL;
  const [loading, setLoading] = useState(true);
  const [number, setNumber] = useState("");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState([]);
  const [ccInput, setCcInput] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!invoiceId) return undefined;
    let cancelled = false;
    setLoading(true); setError(""); setCcInput(""); setSending(false);
    const token = localStorage.getItem("token");
    axios
      .get(`${API_URL}/invoices/getSingle/${invoiceId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        if (cancelled) return;
        const dealEmails = [...new Set((data.items || []).map((i) => i.deal?.email).filter(Boolean))];
        setNumber(`${data.invoiceType || "Invoice"} #${data.invoicenumber || ""}`);
        setTo(data.clientEmail || dealEmails.join(", "));
        setCc(Array.isArray(data.ccEmails) ? data.ccEmails : []);
      })
      .catch(() => { if (!cancelled) setError("Could not load the invoice."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [invoiceId, API_URL]);

  // Turns what is typed in the CC box into chips; returns false if something is not an email
  const addCc = (raw) => {
    const list = splitEmails(raw);
    if (!list.length) return true;
    const bad = list.filter((e) => !EMAIL_RE.test(e));
    if (bad.length) { setError(`Not a valid email: ${bad.join(", ")}`); return false; }
    setCc((prev) => {
      const seen = new Set(prev.map((e) => e.toLowerCase()));
      return [...prev, ...list.filter((e) => !seen.has(e.toLowerCase()) && seen.add(e.toLowerCase()))];
    });
    setCcInput("");
    setError("");
    return true;
  };

  const onCcKey = (e) => {
    if (["Enter", ",", ";", " ", "Tab"].includes(e.key) && ccInput.trim()) {
      e.preventDefault();
      addCc(ccInput);
    } else if (e.key === "Backspace" && !ccInput && cc.length) {
      setCc((prev) => prev.slice(0, -1));
    }
  };

  const submit = async () => {
    const toList = splitEmails(to);
    if (!toList.length) return setError("Enter the client's email.");
    const badTo = toList.filter((e) => !EMAIL_RE.test(e));
    if (badTo.length) return setError(`Not a valid email: ${badTo.join(", ")}`);
    // A half-typed CC email counts too
    let ccList = cc;
    if (ccInput.trim()) {
      const typed = splitEmails(ccInput);
      if (typed.some((e) => !EMAIL_RE.test(e))) return setError(`Not a valid email: ${typed.filter((e) => !EMAIL_RE.test(e)).join(", ")}`);
      ccList = [...new Set([...cc, ...typed])];
    }
    const toKeys = new Set(toList.map((e) => e.toLowerCase()));
    ccList = ccList.filter((e) => !toKeys.has(e.toLowerCase()));
    if (ccList.length > 20) return setError("You can add up to 20 CC emails.");
    setSending(true);
    try {
      await onSend({ toEmail: toList.join(", "), ccEmails: ccList });
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to send the email.");
      setSending(false);
    }
  };

  return (
    <Dialog open={!!invoiceId} onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent className="w-[95vw] max-w-md sm:max-w-md p-0 gap-0 overflow-hidden">
        <DialogHeader className="border-b px-5 py-4 pr-12">
          <DialogTitle className="text-base font-semibold text-gray-800">
            Send {number || "invoice"}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading...
          </div>
        ) : (
          <div className="space-y-4 px-5 py-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">To</label>
              <input
                type="text"
                value={to}
                onChange={(e) => { setTo(e.target.value); setError(""); }}
                placeholder="client@example.com"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                CC <span className="font-normal text-gray-400">(optional — press Enter after each email)</span>
              </label>
              <div className="flex min-h-[40px] flex-wrap items-center gap-1.5 rounded-md border border-gray-300 px-2 py-1.5 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
                {cc.map((email) => (
                  <span key={email} className="inline-flex max-w-full items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs text-blue-700">
                    <span className="truncate">{email}</span>
                    <button
                      type="button"
                      onClick={() => setCc((prev) => prev.filter((e) => e !== email))}
                      className="rounded-full text-blue-400 hover:text-blue-700"
                      aria-label={`Remove ${email}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={ccInput}
                  onChange={(e) => { setCcInput(e.target.value); setError(""); }}
                  onKeyDown={onCcKey}
                  onBlur={() => ccInput.trim() && addCc(ccInput)}
                  placeholder={cc.length ? "" : "name@example.com"}
                  className="min-w-[140px] flex-1 border-0 bg-transparent px-1 py-0.5 text-sm focus:outline-none"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t bg-gray-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={loading || sending}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? "Sending..." : "Send"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendInvoiceEmailModal;
