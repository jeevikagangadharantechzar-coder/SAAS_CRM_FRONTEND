// Inline warning under the Admin's "Manager" dropdown on a lead / deal:
// shown when the record already has a manager and a DIFFERENT one is picked.
// A lead/deal can have only one manager — saving replaces the current one.

import { AlertTriangle } from "lucide-react";

const nameOf = (u) => (u && typeof u === "object" ? `${u.firstName || ""} ${u.lastName || ""}`.trim() : "");

export default function ManagerReplaceWarning({ current, selectedId, kind = "lead" }) {
  const currentId = current?._id || current || "";
  if (!currentId || !selectedId || String(currentId) === String(selectedId)) return null;
  const currentName = nameOf(current) || "another manager";
  return (
    <p className="mt-1.5 flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>
        This {kind} is already assigned to manager <strong>{currentName}</strong>. You can assign only one
        manager for a {kind} — saving will replace {currentName}.
      </span>
    </p>
  );
}
