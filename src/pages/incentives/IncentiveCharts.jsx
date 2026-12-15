// Friendly charts for the Incentives → Analysis tab. Plain HTML/SVG, no chart
// library: each one answers a single question and is readable at a glance.
//   WaitingTrack — circles moving right the longer an incentive waits
//   GrowthArrows — last period → this period, one arrow per person
//   TopPerformers — who brought in the most, and what they earned
//   PaySpeed     — days from the client paying to the sales person being paid
//   StageRing    — half ring split by stage, with the list beside it
//   MethodRing   — payment methods by how often they are used, most used in the middle
//   MonthHills   — earned month by month, coloured low / middle / high
import { useLayoutEffect, useRef, useState } from "react";
import {
  Banknote, Building2, FileCheck, Globe, MoreHorizontal, Smartphone,
} from "lucide-react";
import { CURRENCY_SYMBOLS } from "../../components/CurrencyLogo";
import { INCENTIVE_STATUS, methodLabel } from "./incentiveUtils";

const BLUE = "#2563eb"; // the CRM's main colour; green / amber / red only mean good / waiting / late
const GREEN = "#22c55e";
const AMBER = "#f59e0b";
const RED = "#ef4444";
const GRAY = "#9aa1ab";

/** Whole numbers only — cents are noise on a chart. */
export const shortMoney = (currency, n) => {
  const v = Number(n) || 0;
  const digits = Math.abs(v) > 0 && Math.abs(v) < 100 && !Number.isInteger(v) ? 2 : 0;
  return `${CURRENCY_SYMBOLS[currency] || `${currency || ""} `}${v.toLocaleString(currency === "INR" ? "en-IN" : undefined, { maximumFractionDigits: digits })}`;
};

const useWidth = () => {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return undefined;
    setWidth(ref.current.clientWidth); // draw right away; the observer handles later resizes
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
};

/**
 * One tooltip per chart. Spread `tip(content, onOpen)` on a mark: shows on hover
 * and keyboard focus, and makes the mark clickable when onOpen is given.
 */
const useTip = () => {
  const [state, setState] = useState(null);
  const tip = (content, onOpen) => {
    const show = (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      setState({ content, x: r.left + r.width / 2, y: r.top });
    };
    return {
      onMouseEnter: show, onFocus: show,
      onMouseLeave: () => setState(null), onBlur: () => setState(null),
      tabIndex: 0,
      ...(onOpen && {
        role: "button",
        onClick: onOpen,
        onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } },
        style: { cursor: "pointer" },
      }),
    };
  };
  const node = state && (
    <div
      className="fixed z-50 pointer-events-none rounded-lg px-3 py-2 text-xs shadow-lg"
      style={{
        background: "#1f2430", color: "#fff", maxWidth: 220,
        left: Math.min(Math.max(state.x, 115), window.innerWidth - 115), top: Math.max(state.y - 8, 70),
        transform: "translate(-50%, -100%)",
      }}
    >
      {state.content}
    </div>
  );
  return [tip, node];
};

/* ───────────── Waiting ───────────── */

const ZONES = [
  { key: "new", label: "New", range: "0 – 7 days", color: GREEN },
  { key: "waiting", label: "Waiting", range: "8 – 30 days", color: AMBER },
  { key: "late", label: "Too long", range: "Over 30 days", color: RED },
];
export const daysText = (n) => (n === 0 ? "Today" : `${n} day${n !== 1 ? "s" : ""}`);
export const zoneColor = (zone) => ZONES.find((z) => z.key === zone)?.color || GRAY;

// Where in its zone (0–1) a number of days sits. "Too long" has no upper limit,
// so it stretches to the longest wait (at least 90 days).
const spot = (days, longest) =>
  days <= 7 ? days / 7 : days <= 30 ? (days - 8) / 22 : Math.log(days / 31) / Math.log(Math.max(longest, 90) / 31);

export function WaitingTrack({ waiting, currency, showPerson, onOpen }) {
  const [ref, width] = useWidth();
  const [tip, tipNode] = useTip();
  const H = 130;
  const gap = 4;
  const zoneW = (width - gap * 2) / 3;
  const biggest = Math.max(1, ...waiting.items.map((i) => i.amount));
  const maxR = width < 520 ? 15 : 22;

  const longest = Math.max(0, ...waiting.items.map((i) => i.days));

  // Big circles first; each takes the free spot nearest the middle, and moves a
  // little sideways (inside its zone) when its own column is full
  const placed = [];
  if (width > 0) {
    [...waiting.items].sort((a, b) => b.amount - a.amount).forEach((item) => {
      const r = Math.max(6, Math.sqrt(item.amount / biggest) * maxR);
      const z = ZONES.findIndex((x) => x.key === item.zone);
      const minX = z * (zoneW + gap) + r + 6;
      const maxX = Math.max(minX, minX + zoneW - 2 * r - 12);
      const ownX = minX + spot(item.days, longest) * (maxX - minX);
      let best = null;
      for (let side = 0; side <= 48 && best?.overlap !== 0; side += 6) {
        for (const x of side ? [ownX - side, ownX + side] : [ownX]) {
          if (x < minX || x > maxX) continue;
          for (let off = 0; off <= H / 2 - r - 4 && best?.overlap !== 0; off += 4) {
            for (const y of off ? [H / 2 - off, H / 2 + off] : [H / 2]) {
              const overlap = placed.reduce((s, p) => s + Math.max(0, p.r + r + 2 - Math.hypot(p.x - x, p.y - y)), 0);
              if (!best || overlap < best.overlap) best = { x, y, overlap };
            }
          }
        }
      }
      placed.push({ item, x: best?.x ?? ownX, y: best?.y ?? H / 2, r });
    });
  }

  return (
    <div ref={ref}>
      <div className="relative" style={{ height: H }}>
        <div className="absolute inset-0 grid grid-cols-3" style={{ gap }}>
          {ZONES.map((z) => <div key={z.key} className="rounded-xl" style={{ background: z.color, opacity: 0.1 }} />)}
        </div>
        {width > 0 && (
          <svg width={width} height={H} className="absolute inset-0" aria-label="Pending incentives by days waiting">
            {placed.map(({ item, x, y, r }) => (
              <g
                key={item._id}
                className="outline-none [&:hover>circle]:opacity-80 [&:focus-visible>circle]:opacity-80"
                aria-label={`${item.salesPerson}, invoice ${item.invoiceNumber}, ${shortMoney(currency, item.amount)}, ${item.days} days`}
                {...tip(
                  <>
                    <b>{shortMoney(currency, item.amount)}</b>{showPerson ? ` · ${item.salesPerson}` : ""}
                    <br />Invoice #{item.invoiceNumber}
                    <br />{item.days === 0 ? "Invoice paid today" : `Waiting ${daysText(item.days)}`}
                  </>,
                  () => onOpen(item._id)
                )}
              >
                <circle cx={x} cy={y} r={r} fill={zoneColor(item.zone)} stroke="#fff" strokeWidth="2" />
              </g>
            ))}
          </svg>
        )}
      </div>
      <div className="grid grid-cols-3 mt-2 text-center" style={{ gap }}>
        {ZONES.map((z) => {
          const t = waiting.zones[z.key];
          return (
            <div key={z.key} className="min-w-0">
              <div className="text-sm font-semibold text-gray-800">{z.label}</div>
              <div className="text-xs text-gray-500">{z.range}</div>
              <div className="text-xs sm:text-sm text-gray-700 mt-0.5 break-words">
                {t.count ? `${t.count} · ${shortMoney(currency, t.amount)}` : "None"}
              </div>
            </div>
          );
        })}
      </div>
      {tipNode}
    </div>
  );
}

/* ───────────── Growth ───────────── */

export function GrowthArrows({ rows, currency, onPick }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.before]));
  const pos = (v) => (v / max) * 94 + 3; // % of the track
  return (
    <ul className="max-h-96 overflow-y-auto pr-1">
      {rows.map((r) => {
        const diff = Math.round((r.now - r.before) * 100) / 100;
        const color = diff > 0 ? GREEN : diff < 0 ? RED : GRAY;
        const [a, b] = [pos(r.before), pos(r.now)];
        return (
          <li key={String(r._id)}>
            <button
              type="button"
              onClick={() => onPick(String(r._id))}
              title={`${r.name}: ${shortMoney(currency, r.before)} before, ${shortMoney(currency, r.now)} now`}
              className="w-full flex items-center gap-3 py-2.5 px-1 rounded-lg hover:bg-gray-50 text-left"
            >
              <span className="w-20 sm:w-24 truncate text-sm font-medium text-gray-800">{r.name}</span>
              <span className="relative flex-1 h-5 min-w-0">
                <span className="absolute inset-x-0 top-1/2 h-px bg-gray-200" />
                {diff !== 0 && (
                  <>
                    <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full"
                      style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%`, background: color, opacity: 0.35 }} />
                    <span className="absolute top-1/2 w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{ left: `${a}%`, background: GRAY }} />
                  </>
                )}
                {diff === 0 ? (
                  <span className="absolute top-1/2 w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${b}%`, background: color }} />
                ) : (
                  <svg viewBox="0 0 16 18" width="16" height="18" className="absolute top-1/2" aria-hidden="true"
                    style={{ left: `${b}%`, transform: `translate(-50%, -50%) ${diff < 0 ? "scaleX(-1)" : ""}` }}>
                    <path d="M1 1 L15 9 L1 17 Z" fill={color} />
                  </svg>
                )}
              </span>
              <span className="w-24 text-right text-sm font-semibold text-gray-800 whitespace-nowrap">
                {diff > 0 ? `▲ ${shortMoney(currency, diff)}` : diff < 0 ? `▼ ${shortMoney(currency, -diff)}` : "Same"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────── Top performers ───────────── */

const RANK = ["bg-amber-100 text-amber-800", "bg-slate-200 text-slate-700", "bg-orange-100 text-orange-800"];

export function TopPerformers({ rows, currency, onPick }) {
  const max = Math.max(1, ...rows.map((r) => r.sales));
  return (
    <ul className="max-h-96 overflow-y-auto pr-1">
      {rows.map((r, i) => (
        <li key={String(r._id)}>
          <button type="button" onClick={() => onPick(String(r._id))} title={`See ${r.name}'s analysis`}
            className="w-full flex items-center gap-3 py-2 px-1 rounded-lg hover:bg-gray-50 text-left">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${RANK[i] || "bg-gray-100 text-gray-600"}`}>{i + 1}</span>
            <span className="flex-1 min-w-0">
              <span className="flex justify-between gap-3 text-sm">
                <span className="font-medium text-gray-800 truncate">{r.name}</span>
                <span className="font-semibold text-gray-900 whitespace-nowrap">{shortMoney(currency, r.sales)}</span>
              </span>
              <span className="block h-1.5 rounded-full bg-gray-100 my-1 overflow-hidden">
                <span className="block h-full rounded-full" style={{ width: `${Math.max((r.sales / max) * 100, 2)}%`, background: BLUE }} />
              </span>
              <span className="flex justify-between gap-3 text-xs text-gray-500">
                <span>{r.count} paid invoice{r.count !== 1 ? "s" : ""}</span>
                <span className="whitespace-nowrap">earned {shortMoney(currency, r.earned)}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ───────────── Pay speed ───────────── */

const SPEED_LABEL = { new: "Within 7 days", waiting: "8 – 30 days", late: "Over 30 days" };
const dayCount = (n) => (n === 0 ? "same day" : `${n} day${n !== 1 ? "s" : ""}`);

export function PaySpeed({ speed, compareText, showPerson, onOpen }) {
  const { average, averageBefore, zones, count, fastest, slowest } = speed;
  const diff = averageBefore === null ? null : Math.round((average - averageBefore) * 10) / 10;
  const edge = (label, e) => (
    <button type="button" onClick={() => onOpen(e._id)} className="text-left rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 min-w-0">
      <span className="block text-xs text-gray-500">{label}</span>
      <span className="block text-sm font-semibold text-gray-900">{dayCount(e.days)}</span>
      <span className="block text-xs text-gray-500 truncate">{showPerson ? `${e.salesPerson} · ` : ""}#{e.invoiceNumber}</span>
    </button>
  );
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
      <div className="flex-shrink-0">
        <div className="text-3xl font-bold text-gray-900 leading-none">{average} <span className="text-base font-medium text-gray-500">day{average !== 1 ? "s" : ""}</span></div>
        <div className="text-sm text-gray-500 mt-1">on average</div>
        {diff !== null && (
          <div className="text-xs mt-2 text-gray-600">
            {diff === 0 ? "Same as" : <><b style={{ color: diff < 0 ? GREEN : RED }}>{diff < 0 ? "▼" : "▲"} {Math.abs(diff)} day{Math.abs(diff) !== 1 ? "s" : ""} {diff < 0 ? "faster" : "slower"}</b> than</>} {compareText}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex gap-0.5 h-3">
          {ZONES.filter((z) => zones[z.key].count).map((z) => (
            <span key={z.key} className="rounded-sm first:rounded-l-full last:rounded-r-full" title={`${SPEED_LABEL[z.key]}: ${zones[z.key].count}`}
              style={{ flexGrow: zones[z.key].count, flexBasis: 0, minWidth: 6, background: z.color }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-600">
          {ZONES.map((z) => (
            <span key={z.key} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: z.color }} /> {SPEED_LABEL[z.key]} <b className="text-gray-800">{zones[z.key].count}</b>
            </span>
          ))}
        </div>
        {count > 1 && <div className="grid grid-cols-2 gap-3 mt-4">{edge("Fastest", fastest)}{edge("Slowest", slowest)}</div>}
      </div>
    </div>
  );
}

/* ───────────── Stages ───────────── */

const ARC = "M 14 100 A 86 86 0 0 1 186 100"; // half circle, drawn left to right

export function StageRing({ stages, currency, onOpen }) {
  const [tip, tipNode] = useTip();
  const total = Object.values(stages).reduce((s, b) => s + (b?.amount || 0), 0);
  const count = Object.values(stages).reduce((s, b) => s + (b?.count || 0), 0);
  // Rejected / cancelled only appear when there is something in them
  const rows = ["pending", "paid", "on_hold", "rejected", "cancelled"]
    .map((key) => ({ key, ...INCENTIVE_STATUS[key], count: stages[key]?.count || 0, amount: stages[key]?.amount || 0 }))
    .filter((r) => r.count || ["pending", "paid", "on_hold"].includes(r.key))
    .map((r) => ({ ...r, share: total > 0 ? (r.amount / total) * 100 : 0 }));
  const shareText = (r) => (r.amount > 0 && r.share < 1 ? "<1%" : `${Math.round(r.share)}%`);

  let start = 0;
  const parts = rows.filter((r) => r.amount > 0).map((r) => {
    const part = { ...r, start };
    start += r.share;
    return part;
  });
  const gap = parts.length > 1 ? 0.8 : 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-full max-w-[230px] flex-shrink-0">
        <svg viewBox="0 0 200 106" className="w-full" aria-label="Incentive money by stage">
          <path d={ARC} fill="none" className="stroke-gray-200" strokeWidth="20" />
          {parts.map((p) => (
            <g key={p.key} className="outline-none hover:opacity-80 focus-visible:opacity-80" aria-label={`${p.label}: ${shortMoney(currency, p.amount)}`}
              {...tip(<><b>{p.label}</b> · {shareText(p)}<br />{shortMoney(currency, p.amount)}</>, () => onOpen(p.key))}>
              <path d={ARC} fill="none" stroke={p.chart} strokeWidth="20" pathLength="100"
                strokeDasharray={`${Math.max(p.share - gap, 0.6)} 200`} strokeDashoffset={-p.start} />
            </g>
          ))}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center pointer-events-none">
          <div className="text-xl font-bold text-gray-900 leading-tight">{shortMoney(currency, total)}</div>
          <div className="text-xs text-gray-500">{count} incentive{count !== 1 ? "s" : ""}</div>
        </div>
      </div>
      <ul className="w-full flex-1 min-w-0 divide-y divide-gray-100">
        {rows.map((r) => (
          <li key={r.key}>
            <button type="button" disabled={!r.count} onClick={() => onOpen(r.key)} title={r.count ? `See these ${r.count}` : undefined}
              className="w-full flex items-center gap-2.5 py-2 text-sm text-left enabled:hover:bg-gray-50">
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: r.chart }} />
              <span className="flex-1 min-w-0 truncate text-gray-700">{r.label} <span className="text-gray-400">({r.count})</span></span>
              <span className="font-semibold text-gray-900 whitespace-nowrap">{shortMoney(currency, r.amount)}</span>
              <span className="w-10 text-right text-gray-500">{shareText(r)}</span>
            </button>
          </li>
        ))}
      </ul>
      {tipNode}
    </div>
  );
}

/* ───────────── Payment methods ───────────── */

const METHOD_ICON = { cash: Banknote, cheque: FileCheck, upi: Smartphone, bank_transfer: Building2, online: Globe, other: MoreHorizontal };
// Each method keeps its colour; named "Other" methods take the colours left over
const METHOD_COLOR = { cash: "#2f84e3", upi: "#e86a28", bank_transfer: "#00a888", cheque: "#8a63e8", online: "#e2578f", other: "#d28e05" };
const REST = "#94a3b8";
const MAX_PARTS = 6; // ring parts; everything after the top 6 is drawn as one grey part
const shortMethod = (m) => m.name || methodLabel(m.method).replace(/\s*\(.*\)/, ""); // "Bank Transfer (NEFT/IMPS)" → "Bank Transfer"
const timesText = (n) => `${n} payment${n !== 1 ? "s" : ""}`;

export function MethodRing({ methods, currency }) {
  const [tip, tipNode] = useTip();
  const total = methods.reduce((s, m) => s + m.count, 0);
  const sorted = [...methods].sort((a, b) => b.count - a.count || b.amount - a.amount);
  const keepsOwn = (m) => !m.name && METHOD_COLOR[m.method];
  const used = new Set(sorted.slice(0, MAX_PARTS).filter(keepsOwn).map((m) => METHOD_COLOR[m.method]));
  const free = Object.values(METHOD_COLOR).filter((col) => !used.has(col));
  const rows = sorted.map((m, i) => {
    const share = (m.count / total) * 100;
    return {
      ...m, share,
      key: `${m.method}:${m.name || ""}`,
      label: shortMethod(m),
      icon: METHOD_ICON[m.method] || MoreHorizontal,
      color: i >= MAX_PARTS ? REST : keepsOwn(m) || free.shift() || REST,
      shareText: share < 1 ? "<1%" : `${Math.round(share)}%`,
    };
  });
  const rest = rows.slice(MAX_PARTS);
  const parts = rows.slice(0, MAX_PARTS);
  if (rest.length) {
    const count = rest.reduce((s, r) => s + r.count, 0);
    parts.push({ key: "rest", label: `${rest.length} more`, color: REST, count, amount: rest.reduce((s, r) => s + r.amount, 0), share: (count / total) * 100 });
  }
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((s, p) => s + p.share, 0));
  const gap = parts.length > 1 ? 1 : 0;
  const tied = rows.filter((r) => r.count === rows[0].count).length;
  const TopIcon = rows[0].icon;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-44 h-44 flex-shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-label="Payments by method">
          {parts.map((p, i) => (
            <g key={p.key} className="outline-none hover:opacity-80 focus-visible:opacity-80" aria-label={`${p.label}: ${timesText(p.count)}`}
              {...tip(<><b>{p.label}</b><br />{timesText(p.count)}<br />{shortMoney(currency, p.amount)}</>)}>
              <circle cx="60" cy="60" r="50" fill="none" stroke={p.color} strokeWidth="15" pathLength="100"
                strokeDasharray={`${Math.max(p.share - gap, 0.6)} 200`} strokeDashoffset={-starts[i]} />
            </g>
          ))}
        </svg>
        <div className="absolute inset-7 flex flex-col items-center justify-center text-center pointer-events-none">
          {tied > 1 ? (
            <>
              <div className="text-xl font-bold text-gray-900 leading-tight">Equal</div>
              <div className="text-xs text-gray-500">{tied} methods used the same</div>
            </>
          ) : (
            <>
              <TopIcon className="w-5 h-5" style={{ color: rows[0].color }} />
              <div className="max-w-full truncate text-sm font-semibold text-gray-800 mt-0.5">{rows[0].label}</div>
              <div className="text-xl font-bold text-gray-900 leading-tight">{rows[0].shareText}</div>
            </>
          )}
        </div>
      </div>
      <ul className="w-full flex-1 min-w-0 divide-y divide-gray-100 max-h-72 overflow-y-auto">
        {rows.map((r) => {
          const Icon = r.icon;
          return (
            <li key={r.key} className="flex items-center gap-2.5 py-2 text-sm">
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: r.color }} />
              <Icon className="w-4 h-4 text-gray-500 flex-shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-gray-700" title={r.label}>{r.label}</span>
                <span className="block text-xs text-gray-500">{shortMoney(currency, r.amount)}</span>
              </span>
              <span className="font-semibold text-gray-900 whitespace-nowrap">{timesText(r.count)}</span>
              <span className="w-10 text-right text-gray-500">{r.shareText}</span>
            </li>
          );
        })}
      </ul>
      {tipNode}
    </div>
  );
}

/* ───────────── One person's months ───────────── */

const monthName = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short" });
};
const monthFull = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
};

// Colour by size next to the best month shown: bottom, middle and top third
const LEVELS = [
  { key: "low", label: "Low month", color: "#3b82f6" },
  { key: "middle", label: "Middle month", color: "#fbbf24" },
  { key: "high", label: "High month", color: GREEN },
];
const levelOf = (amount, max) => LEVELS[amount > (max * 2) / 3 ? 2 : amount > max / 3 ? 1 : 0];

export function MonthHills({ months, currency }) {
  const [ref, width] = useWidth();
  const [tip, tipNode] = useTip();
  const base = 170;
  const step = width / months.length;
  // Narrow screens: name every 2nd (or 3rd) month, counted back from the current one, so names never touch
  const every = Math.max(1, Math.ceil(36 / (step || 36)));
  const max = Math.max(...months.map((m) => m.amount)) || 1;
  const best = months.reduce((b, m, i) => (m.amount > months[b].amount ? i : b), 0);
  const last = months.length - 1;
  const hillH = (i) => (months[i].amount / max) * 130;
  // Amount text: kept inside the chart at both ends
  const halfText = (i) => shortMoney(currency, months[i].amount).length * 3.8;
  const textX = (i) => Math.min(Math.max(step * i + step / 2, halfText(i)), width - halfText(i));
  // This month's amount is left out when a taller mountain beside it would be under the text
  const nameLast = !months.some((m, i) => i !== last && hillH(i) > hillH(last) + 6
    && Math.abs(step * i + step / 2 - textX(last)) < halfText(last) + step * 0.2);
  const nameBest = best === last || !nameLast || textX(last) - textX(best) > halfText(last) + halfText(best) + 6;
  return (
    <div ref={ref} className="overflow-hidden">
      {width > 0 && (
        <svg width={width} height={200} aria-label="Incentives earned month by month">
          <line x1="0" x2={width} y1={base} y2={base} stroke="#e5e7eb" />
          {months.map((m, i) => {
            const c = step * i + step / 2;
            const h = hillH(i);
            const w = step * 0.5;
            const now = i === last;
            const named = (now && nameLast) || (i === best && nameBest);
            return (
              <g key={m.month} className="outline-none" {...tip(<><b>{monthFull(m.month)}</b><br />{shortMoney(currency, m.amount)}{m.amount > 0 && <><br />{levelOf(m.amount, max).label}</>}</>)}>
                <rect x={step * i} y="0" width={step} height={base} fill="transparent" />
                {h > 0 && (
                  <path
                    d={`M${c - w} ${base} C${c - w * 0.4} ${base} ${c - w * 0.4} ${base - h} ${c} ${base - h} S${c + w * 0.4} ${base} ${c + w} ${base} Z`}
                    fill={levelOf(m.amount, max).color}
                  />
                )}
                {named && m.amount > 0 && (
                  <text x={textX(i)} y={base - h - 10} textAnchor="middle" className="fill-gray-800 text-xs font-semibold">{shortMoney(currency, m.amount)}</text>
                )}
                {(last - i) % every === 0 && (
                  <text x={Math.min(Math.max(c, 14), width - 14)} y={base + 20} textAnchor="middle" className={`text-xs ${now ? "fill-gray-800 font-semibold" : "fill-gray-500"}`}>{monthName(m.month)}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 mt-3 text-xs text-gray-600">
        {LEVELS.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} /> {l.label}
          </li>
        ))}
      </ul>
      {tipNode}
    </div>
  );
}
