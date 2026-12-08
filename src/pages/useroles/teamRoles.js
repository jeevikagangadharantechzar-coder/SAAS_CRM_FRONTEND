// Team hierarchy helpers (Admin → Manager → users). A manager is any user
// whose role has the "Team Manager" permission; the Admin role never is.

const isAdminRoleName = (name) => String(name || "").trim().toLowerCase() === "admin";

export const isManagerRole = (role) => !!role && !isAdminRoleName(role.name) && !!role.permissions?.team_manager;

// Can a user with this role have a manager? (Admins and managers can't.)
export const canHaveManager = (role) => !!role && !isAdminRoleName(role.name) && !isManagerRole(role);
