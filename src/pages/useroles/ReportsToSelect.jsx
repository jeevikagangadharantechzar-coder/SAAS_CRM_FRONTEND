// "Reports to (Manager)" field for the Add / Edit User forms.
//
// A manager is any user whose role has the "Team Manager" permission. Admins
// and managers never report to anyone, so the field is hidden for them (the
// backend clears it too).

import { isManagerRole, canHaveManager } from "./teamRoles";

export default function ReportsToSelect({ value, onChange, role, users = [], currentUserId = null }) {
  if (!canHaveManager(role)) {
    if (!isManagerRole(role)) return null;
    return (
      <div className="sm:col-span-2">
        <label className="text-sm font-medium text-gray-700 mb-1 block">Reports to (Manager)</label>
        <p className="text-xs text-gray-500 p-2.5 border border-dashed border-gray-300 rounded-lg">
          This is a manager role. Managers don&apos;t report to anyone. Pick their team members from each
          member&apos;s own &quot;Reports to&quot; field.
        </p>
      </div>
    );
  }

  const managers = users
    .filter((u) => isManagerRole(u.role) && String(u._id) !== String(currentUserId || ""))
    .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));

  return (
    <div className="sm:col-span-2">
      <label className="text-sm font-medium text-gray-700 mb-1 block">Reports to (Manager)</label>
      <select
        name="reportsTo"
        value={value || ""}
        onChange={onChange}
        className="p-2.5 border border-gray-300 rounded-lg w-full transition-all duration-200 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      >
        <option value="">No manager</option>
        {managers.map((m) => (
          <option key={m._id} value={m._id}>
            {`${m.firstName || ""} ${m.lastName || ""}`.trim() || m.email}
            {m.role?.name ? ` (${m.role.name})` : ""}
            {m.status === "Inactive" ? " (Inactive)" : ""}
          </option>
        ))}
      </select>
      <p className="text-xs text-gray-500 mt-1">
        {managers.length === 0
          ? "No managers yet. Turn on \"Team Manager\" on a role (Roles tab) and give that role to a user first."
          : "The manager can see and work on this user's leads and deals."}
      </p>
    </div>
  );
}
