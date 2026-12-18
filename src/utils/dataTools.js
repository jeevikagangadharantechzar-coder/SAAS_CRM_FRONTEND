import { isTeamManager } from "./roles";

// Data tools = Import, Export (Excel / CSV / PDF reports) and the invoice PDF
// Download. Sales persons and team managers don't get them; every other role
// (Admin, Finance, Accounts, custom roles) keeps what it had before.
// Mirrors isDataToolsBlocked in the backend's services/dataTools.service.js.
//
// Not covered on purpose: attachments, images, Document Hub files, chat /
// email / WhatsApp media and voice notes — those downloads stay open to all.
export const canUseDataTools = () => {
  try {
    const role = JSON.parse(localStorage.getItem("user") || "{}")?.role;
    const name = String(role?.name || "").toLowerCase();
    if (name === "admin") return true;
    if (isTeamManager(role)) return false;
    return name !== "sales";
  } catch {
    return false;
  }
};
