import { Users, Check } from "react-feather";

// Separate from PermissionsGrid on purpose: this switch changes WHO the role
// sees (their team), not which modules it can open — and "Select All" in the
// grid must never turn a role into a manager by accident.
export default function TeamManagerToggle({ checked, onChange, roleName = "" }) {
  if (String(roleName).trim().toLowerCase() === "admin") return null;

  return (
    <label
      className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
        checked ? "bg-indigo-50 border-indigo-500" : "bg-white border-gray-200 hover:bg-gray-50"
      }`}
    >
      <div
        className={`mt-0.5 flex items-center justify-center w-6 h-6 rounded border shrink-0 ${
          checked ? "bg-indigo-500 border-transparent text-white" : "bg-white border-gray-300"
        }`}
      >
        <input
          type="checkbox"
          checked={!!checked}
          onChange={onChange}
          className="absolute opacity-0 h-0 w-0"
        />
        {checked && <Check size={14} />}
      </div>
      <Users size={18} className={`mt-0.5 shrink-0 ${checked ? "text-indigo-600" : "text-gray-500"}`} />
      <div>
        <div className={`text-sm font-medium ${checked ? "text-indigo-800" : "text-gray-800"}`}>
          Team Manager
        </div>
        <p className="text-xs text-gray-500 mt-0.5">
          Users with this role supervise a team. Pick their team members in each user&apos;s
          &quot;Reports to&quot; field. They work on their team&apos;s leads and deals instead of having
          their own (e.g. Sales Manager, Finance Manager).
        </p>
      </div>
    </label>
  );
}
