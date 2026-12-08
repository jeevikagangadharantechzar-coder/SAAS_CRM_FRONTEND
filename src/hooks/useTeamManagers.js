import { useEffect, useState } from "react";
import axios from "axios";
import { isManagerRole } from "../pages/useroles/teamRoles";

// Active team managers (users whose role has the "Team Manager" permission),
// for the Admin's "Manager" field on a lead / deal — the manager attached to
// that one record only. Pass enabled=false (non-Admin) to skip the request.
export default function useTeamManagers(enabled = true) {
  const [managers, setManagers] = useState([]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        const { data } = await axios.get(`${import.meta.env.VITE_API_URL}/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const list = (data?.users || [])
          .filter((u) => isManagerRole(u.role) && u.status !== "Inactive")
          .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
        if (!cancelled) setManagers(list);
      } catch (err) {
        console.error("Error fetching team managers:", err);
      }
    })();
    return () => { cancelled = true; };
  }, [enabled]);

  return managers;
}

// "Ravi K (Sales Manager)" option label.
export const managerOptionLabel = (m) =>
  `${`${m.firstName || ""} ${m.lastName || ""}`.trim() || m.email}${m.role?.name ? ` (${m.role.name})` : ""}`;
