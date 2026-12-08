// "Manager · N members" badge for the Users table. Hover (or click, for
// touch screens — click pins it open) shows who is in the manager's team.
// The panel is position:fixed so the table's scroll container can't clip it.

import { useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";

const PANEL_WIDTH = 260;

export default function TeamMembersBadge({ members = [] }) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const badgeRef = useRef(null);
  const panelRef = useRef(null);
  const size = members.length;

  const place = () => {
    const r = badgeRef.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - PANEL_WIDTH - 8);
    // Open upwards when there isn't room below (last rows of the table).
    const below = window.innerHeight - r.bottom;
    const top = below < 240 ? Math.max(8, r.top - 8 - Math.min(240, 56 + size * 44)) : r.bottom + 6;
    setPos({ top, left });
  };

  const show = () => { place(); setOpen(true); };
  const hide = () => { if (!pinned) setOpen(false); };

  // Pinned: close on outside click, Escape, or scroll (the anchor moves).
  useEffect(() => {
    if (!pinned) return;
    const onDown = (e) => {
      if (badgeRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setPinned(false); setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") { setPinned(false); setOpen(false); } };
    const onScroll = () => { setPinned(false); setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [pinned]);

  const sorted = [...members].sort((a, b) =>
    `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
  );

  return (
    <span onMouseEnter={show} onMouseLeave={hide} className="inline-block">
      <button
        ref={badgeRef}
        type="button"
        onClick={() => {
          if (pinned) { setPinned(false); setOpen(false); }
          else { place(); setPinned(true); setOpen(true); }
        }}
        className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-xs font-medium hover:bg-indigo-100 cursor-pointer"
        title="Show team members"
        aria-expanded={open}
      >
        <Users size={12} />Manager · {size} member{size !== 1 ? "s" : ""}
      </button>

      {open && (
        <div
          ref={panelRef}
          style={{ position: "fixed", top: pos.top, left: pos.left, width: PANEL_WIDTH }}
          className="z-50 bg-white border border-gray-200 rounded-lg shadow-lg text-left"
        >
          <div className="px-3 py-2 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Team members ({size})
          </div>
          {size === 0 ? (
            <p className="px-3 py-3 text-sm text-gray-500">
              No members yet. Set this manager in a user&apos;s &quot;Reports to&quot; field.
            </p>
          ) : (
            <ul className="max-h-60 overflow-y-auto py-1">
              {sorted.map((m) => {
                const inactive = String(m.status || "").toLowerCase() === "inactive";
                return (
                  <li key={m._id} className="px-3 py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${inactive ? "text-gray-400" : "text-gray-800"}`}>
                        {`${m.firstName || ""} ${m.lastName || ""}`.trim() || m.email}
                      </span>
                      {inactive && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 shrink-0">Inactive</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-400 truncate">
                      {m.role?.name || ""}{m.role?.name && m.email ? " · " : ""}{m.email || ""}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </span>
  );
}
