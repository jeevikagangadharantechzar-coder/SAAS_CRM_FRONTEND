import { useState, useEffect } from "react";
import { FileSpreadsheet, Shuffle, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

/**
 * Shown to the Admin when an imported Excel file (leads or deals) already has
 * assignees in it. They choose:
 *   "file"     → assign as per the names/emails in the file (rows that don't
 *                match an active user go to the rotation)
 *   "rotation" → ignore the column; everyone goes to the Lead Assignment
 *                rotation (Settings → Lead Assignment)
 */
export default function ImportAssignModeDialog({ open, entity = "leads", rowCount = 0, filledCount = 0, onConfirm, onCancel }) {
  const [mode, setMode] = useState("file");

  useEffect(() => {
    if (open) setMode("file");
  }, [open]);

  const options = [
    {
      value: "file",
      icon: FileSpreadsheet,
      title: "Assign as per the file",
      text: `Use the names / emails in the file's assignee column. Rows with no match or an inactive user go to the rotation.`,
    },
    {
      value: "rotation",
      icon: Shuffle,
      title: "Use the assignment rotation",
      text: `Ignore the file's assignee column. All ${entity} go round robin to the users chosen in Settings → Lead Assignment.`,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-800">
            <Users className="w-5 h-5" />
            How should these {entity} be assigned?
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-gray-500 -mt-1">
          {filledCount} of {rowCount} row{rowCount === 1 ? "" : "s"} in this file already have an assignee.
        </p>

        <div className="space-y-2 mt-2" role="radiogroup">
          {options.map((opt) => {
            const { value, title, text } = opt;
            const Icon = opt.icon;
            return (
            <label
              key={value}
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                mode === value ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <input
                type="radio"
                name="import-assign-mode"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
                className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
                  <Icon className="w-4 h-4 text-gray-500" /> {title}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{text}</p>
              </div>
            </label>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            Cancel import
          </button>
          <button
            type="button"
            onClick={() => onConfirm(mode)}
            className="px-4 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
          >
            Import
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
