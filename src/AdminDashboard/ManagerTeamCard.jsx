// Dashboard card shown ONLY to team managers (role with "Team Manager"):
//   - how many people work under them (and who), and
//   - leads / deals the Admin attached them to whose sales person is NOT in
//     their team (record.manager = them).

import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { Users, UserCheck, Briefcase, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { isTeamManager } from "../utils/roles";

const fullName = (u) => `${u?.firstName || ""} ${u?.lastName || ""}`.trim();

export default function ManagerTeamCard() {
  const isManager = isTeamManager();
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(isManager);

  useEffect(() => {
    if (!isManager) return;
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(`${import.meta.env.VITE_API_URL}/users/my-team-summary`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!cancelled) setData(res.data);
      } catch (err) {
        console.error("Error loading team summary:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isManager]);

  if (!isManager) return null;
  if (loading) return <Skeleton className="h-48 w-full rounded-xl" />;
  if (!data?.isManager) return null;

  const { members = [], teamCount = 0, activeCount = 0, attached = {} } = data;
  const { leadCount = 0, dealCount = 0, leads = [], deals = [] } = attached;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* My team */}
      <Card className="border-indigo-100">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-5 w-5 text-indigo-600" /> My Team
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl font-bold text-indigo-700">{teamCount}</span>
            <span className="text-sm text-gray-500">
              person{teamCount !== 1 ? "s" : ""} working under you
              {teamCount !== activeCount ? ` · ${activeCount} active` : ""}
            </span>
          </div>
          {members.length === 0 ? (
            <p className="text-sm text-gray-500">No one reports to you yet. The Admin sets this in Users &amp; Roles.</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto divide-y divide-gray-100">
              {members.map((m) => {
                const inactive = String(m.status || "").toLowerCase() === "inactive";
                return (
                  <li key={m._id} className="flex items-center justify-between py-1.5">
                    <span className={`text-sm ${inactive ? "text-gray-400" : "text-gray-800"}`}>
                      {fullName(m) || m.email}
                      {m.role?.name && <span className="text-xs text-gray-400"> · {m.role.name}</span>}
                    </span>
                    {inactive && <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">Inactive</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Attached from outside the team */}
      <Card className="border-amber-100">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-5 w-5 text-amber-600" /> Assigned to You — Outside Your Team
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 mb-3">
            <div className="flex-1 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-xs text-amber-700"><FileText className="h-3.5 w-3.5" /> Leads</div>
              <div className="text-2xl font-bold text-amber-800">{leadCount}</div>
            </div>
            <div className="flex-1 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2">
              <div className="flex items-center gap-1.5 text-xs text-amber-700"><Briefcase className="h-3.5 w-3.5" /> Deals</div>
              <div className="text-2xl font-bold text-amber-800">{dealCount}</div>
            </div>
          </div>
          {leads.length === 0 && deals.length === 0 ? (
            <p className="text-sm text-gray-500">
              No leads or deals from other sales persons are assigned to you.
            </p>
          ) : (
            <ul className="max-h-48 overflow-y-auto divide-y divide-gray-100">
              {leads.map((l) => (
                <li key={`l-${l._id}`}>
                  <button
                    type="button"
                    onClick={() => navigate(`/${tenantSlug}/leads/view/${l._id}`)}
                    className="w-full text-left py-1.5 hover:bg-gray-50 rounded px-1"
                  >
                    <span className="text-sm text-gray-800">{l.leadName}</span>
                    <span className="text-xs text-gray-400"> · Lead · {fullName(l.assignTo) || "Unassigned"}</span>
                  </button>
                </li>
              ))}
              {deals.map((d) => (
                <li key={`d-${d._id}`}>
                  <button
                    type="button"
                    onClick={() => navigate(`/${tenantSlug}/Pipelineview/${d._id}`)}
                    className="w-full text-left py-1.5 hover:bg-gray-50 rounded px-1"
                  >
                    <span className="text-sm text-gray-800">{d.dealName}</span>
                    <span className="text-xs text-gray-400"> · Deal · {fullName(d.assignedTo) || "Unassigned"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(leadCount > leads.length || dealCount > deals.length) && (
            <p className="mt-2 text-xs text-gray-400">Showing the most recent — see all in Leads / Deals.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
