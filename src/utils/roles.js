// Mirrors the backend's SALES_LIKE_ROLES (middlewares/auth.middleware.js):
// roles that get the same UI access as Sales (create lead/deal, import, etc.).
// Access only — "sales team" features (location tracking, sales-user
// dropdowns, leaderboard) still check for the "sales" name alone.
export const SALES_LIKE_ROLES = ["sales", "finance", "accounts"];

export const isSalesLike = (roleName) =>
  SALES_LIKE_ROLES.includes(String(roleName || "").toLowerCase());

// True for Admin, or when the logged-in user's role has the given permission
// toggle on (e.g. "deals_view_all"). Mirrors the backend's hasRolePermission.
export const hasRolePermission = (key) => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return user?.role?.name?.toLowerCase() === "admin" || !!user?.role?.permissions?.[key];
  } catch {
    return false;
  }
};

// Team Manager — a non-Admin role with the "Team Manager" permission. They
// supervise the users who report to them: see and work on their team's
// leads/deals like the Admin does (no delete), and have none of their own.
// Mirrors isManagerUser in the backend's services/team.service.js.
export const isTeamManager = (roleArg) => {
  try {
    const role = roleArg || JSON.parse(localStorage.getItem("user") || "{}")?.role;
    return !!role && String(role.name || "").toLowerCase() !== "admin" && !!role.permissions?.team_manager;
  } catch {
    return false;
  }
};

// "Ravi K (Sales Manager)" — who did something, with their role. Accepts a
// timeline person ({ name, role: "Sales Manager" }) or a populated user
// ({ firstName, lastName, role: { name } }). Returns "" when unknown.
export const personLabel = (p) => {
  if (!p || typeof p !== "object") return "";
  const name = p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim();
  if (!name) return "";
  const role = typeof p.role === "string" ? p.role : p.role?.name;
  return role ? `${name} (${role})` : name;
};

// Admin or team manager — the people who pick an assignee for someone else
// (Admin: anyone, manager: their own team). Sales-type users never do.
export const canAssignToOthers = (roleName) =>
  String(roleName || "").toLowerCase() === "admin" || isTeamManager();
