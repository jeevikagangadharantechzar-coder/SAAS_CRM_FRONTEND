import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { X, Eye } from "lucide-react";
import { getGlobalSettings } from "../../utils/globalSettings";

const API_URL = import.meta.env.VITE_API_URL;

// Document styling for the proposal HTML (TipTap output). Scoped to
// .proposal-doc and written as plain CSS so it stays a white printed page
// even when the CRM is in dark theme.
const DOC_CSS = `
.proposal-doc { color:#1f2937; font-family: Arial, Helvetica, sans-serif; font-size:13px; line-height:1.6; }
.proposal-doc h1 { font-size:24px; font-weight:700; color:#111827; margin:18px 0 10px; letter-spacing:.3px; }
.proposal-doc h2 { font-size:18px; font-weight:700; color:#111827; margin:22px 0 8px; padding-bottom:4px; border-bottom:1px solid #e5e7eb; }
.proposal-doc h3 { font-size:15px; font-weight:700; color:#111827; margin:16px 0 6px; }
.proposal-doc p { margin:0 0 8px; }
.proposal-doc ul { list-style:disc; padding-left:28px; margin:6px 0 10px; }
.proposal-doc ol { list-style:decimal; padding-left:28px; margin:6px 0 10px; }
.proposal-doc li { margin:4px 0; }
.proposal-doc li p { margin:0; }
.proposal-doc strong { font-weight:700; }
.proposal-doc em { font-style:italic; }
.proposal-doc u { text-decoration:underline; }
.proposal-doc a { color:#2563eb; text-decoration:underline; }
.proposal-doc img { max-width:100%; height:auto; }
.proposal-doc hr { border:0; border-top:1px solid #e5e7eb; margin:16px 0; }
.proposal-doc table { width:100%; border-collapse:collapse; margin:10px 0 14px; }
.proposal-doc th { text-align:left; font-weight:700; padding:6px 10px; border-bottom:1px solid #d1d5db; }
.proposal-doc td { padding:8px 10px; border-bottom:1px solid #f3f4f6; vertical-align:top; }
.proposal-doc td p, .proposal-doc th p { margin:0; }
.proposal-doc pre { background:#f3f4f6; padding:10px; border-radius:4px; overflow-x:auto; font-size:12px; }
.proposal-doc blockquote { border-left:3px solid #d1d5db; padding-left:12px; color:#4b5563; margin:8px 0; }
`;

const toUrl = (pth) =>
  pth ? `${API_URL.replace("/api", "")}/${pth.replace(/\\/g, "/")}` : null;

const isEmptyHtml = (html) =>
  !html || !html.replace(/<(?!img)[^>]*>/gi, "").replace(/&nbsp;/g, "").trim();

/**
 * Full-screen preview of a proposal as a document page.
 *   <ProposalPreviewModal open title="..." content={html} onClose={() => ...} />
 * The company logo is shown as a letterhead unless the content already
 * starts with its own image (e.g. a pasted logo), so it never appears twice.
 */
const ProposalPreviewModal = ({ open, onClose, title, content }) => {
  const [logo, setLogo] = useState(null);

  useEffect(() => {
    if (!open) return;
    getGlobalSettings()
      .then((data) => setLogo(toUrl(data?.logo)))
      .catch(() => setLogo(null));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const html = content || "";
  const contentHasOwnLogo = /^\s*(<p>\s*)?<img/i.test(html);
  const empty = isEmptyHtml(html);

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-[1000] flex flex-col bg-black/60"
      onClick={onClose}
    >
      <style>{DOC_CSS}</style>

      {/* Top bar */}
      <div
        className="flex items-center justify-between gap-3 bg-white px-4 py-3 shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Eye className="h-5 w-5 shrink-0 text-blue-600" />
          <span className="truncate font-semibold text-gray-800">
            Preview{title ? ` – ${title}` : ""}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
          aria-label="Close preview"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Page */}
      <div className="flex-1 overflow-y-auto px-3 py-6 sm:py-10">
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ background: "#ffffff", maxWidth: 794, minHeight: 1000 }}
          className="mx-auto rounded-sm px-6 py-8 shadow-2xl sm:px-14 sm:py-12"
        >
          {logo && !contentHasOwnLogo && (
            <div style={{ marginBottom: 16 }}>
              <img src={logo} alt="Company logo" style={{ maxHeight: 64, maxWidth: 260 }} />
            </div>
          )}

          {empty ? (
            <p style={{ color: "#9ca3af", textAlign: "center", marginTop: 80 }}>
              This proposal has no content yet.
            </p>
          ) : (
            <div className="proposal-doc" dangerouslySetInnerHTML={{ __html: html }} />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ProposalPreviewModal;
