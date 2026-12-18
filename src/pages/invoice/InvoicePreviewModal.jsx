import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { Download, Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { canUseDataTools } from "../../utils/dataTools";

// Shows the invoice in place, fetched only when a preview is opened.
//   Can download (Admin, Finance, ...) → the real PDF, reused for Download.
//   Sales persons and team managers  → view only: the invoice as a picture
//     (/invoices/preview/:id). No PDF file, no Download, no browser PDF toolbar.
const InvoicePreviewModal = ({ invoice, onClose }) => {
  const API_URL = import.meta.env.VITE_API_URL;
  const canDownload = canUseDataTools();
  const [fileUrl, setFileUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!invoice?._id) return undefined;
    let objectUrl = null;
    let cancelled = false;
    setFileUrl(null);
    setFailed(false);

    const url = canDownload ? `${API_URL}/invoices/download/${invoice._id}` : `${API_URL}/invoices/preview/${invoice._id}`;
    axios
      .get(url, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(new Blob([res.data], { type: canDownload ? "application/pdf" : "image/png" }));
        setFileUrl(objectUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        toast.error("Failed to load invoice preview.");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [invoice?._id, API_URL, canDownload]);

  const title = `${invoice?.invoiceType || "Invoice"} #${invoice?.invoicenumber || ""}`;
  const noSave = (e) => e.preventDefault();

  return (
    <Dialog open={!!invoice} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[95vw] max-w-5xl sm:max-w-5xl h-[90vh] p-0 flex flex-col gap-0 overflow-hidden">
        <DialogHeader className="flex flex-row items-center justify-between gap-3 border-b px-6 py-4 pr-14">
          <DialogTitle className="text-lg font-semibold">Preview — {title}</DialogTitle>
          {canDownload && fileUrl && (
            <a
              href={fileUrl}
              download={`Invoice_${invoice?.invoicenumber || invoice?._id}.pdf`}
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Download className="h-4 w-4" /> Download
            </a>
          )}
          {!canDownload && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <Eye className="h-3.5 w-3.5" /> View only
            </span>
          )}
        </DialogHeader>
        <div className={`flex-1 bg-gray-100 ${canDownload ? "" : "overflow-auto"}`}>
          {fileUrl && canDownload && (
            <iframe src={fileUrl} title={title} className="h-full w-full border-0" />
          )}
          {fileUrl && !canDownload && (
            <div className="flex justify-center p-3 sm:p-6" onContextMenu={noSave}>
              <img
                src={fileUrl}
                alt={title}
                draggable={false}
                onContextMenu={noSave}
                onDragStart={noSave}
                className="h-auto w-full max-w-[820px] select-none bg-white shadow-md"
              />
            </div>
          )}
          {!fileUrl && (
            <div className="flex h-full items-center justify-center text-sm text-gray-500">
              {failed ? "Preview could not be loaded." : "Generating preview..."}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default InvoicePreviewModal;
