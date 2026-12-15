import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

// Small building blocks shared by the incentive pages. They copy the look of
// the other CRM pages (Invoices, Team Analytics, Invoice view).

/** White card with a title row, like the cards on the Invoice view page. */
export function Panel({ title, hint, icon: Icon, className = "", children }) {
  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col min-w-0 ${className}`}>
      <div className="px-4 sm:px-6 py-4 border-b border-gray-100">
        <h3 className="text-slate-900 flex items-center gap-2">
          {Icon && <Icon className="w-5 h-5 text-blue-600 flex-shrink-0" />}
          <span className="min-w-0 break-words">{title}</span>
        </h3>
        {hint && <p className="text-sm text-slate-600 mt-1">{hint}</p>}
      </div>
      {/* Short content sits in the middle when the card beside it is taller */}
      <div className="p-4 sm:p-6 flex-1 flex flex-col justify-center min-w-0">{children}</div>
    </div>
  );
}

/** Grey switch with a white active button, like the date switch on Team Analytics. */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="inline-flex gap-1 bg-gray-100 rounded-lg p-1 max-w-full overflow-x-auto" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)} aria-pressed={value === o.key}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
            value === o.key ? "bg-white text-blue-700 shadow-sm" : o.alert ? "text-red-600 hover:text-red-700" : "text-gray-500 hover:text-gray-700"}`}>
          {o.label}{o.count !== undefined && <span className="ml-1.5 text-xs opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Number that runs up (or down) to its new value. */
const useCountUp = (target) => {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    const from = last.current;
    const time = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
    const start = performance.now();
    let frame;
    const step = (now) => {
      const p = time ? Math.min(1, Math.max(0, now - start) / time) : 1;
      last.current = p === 1 ? target : from + (target - from) * (1 - (1 - p) ** 3);
      setShown(last.current);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
};

// `fill` is see-through, so the chosen card stays soft in light and dark mode
const TONES = {
  blue: { box: "bg-blue-50", edge: "border-blue-100 hover:border-blue-300", on: "border-blue-300", strong: "text-blue-800", title: "text-blue-700", icon: "text-blue-600", fill: "rgb(37 99 235 / 0.16)" },
  green: { box: "bg-green-50", edge: "border-green-100 hover:border-green-300", on: "border-green-300", strong: "text-green-800", title: "text-green-700", icon: "text-green-600", fill: "rgb(22 163 74 / 0.16)" },
  amber: { box: "bg-amber-50", edge: "border-amber-100 hover:border-amber-300", on: "border-amber-300", strong: "text-amber-800", title: "text-amber-700", icon: "text-amber-600", fill: "rgb(245 158 11 / 0.14)" },
  red: { box: "bg-red-50", edge: "border-red-100 hover:border-red-300", on: "border-red-300", strong: "text-red-800", title: "text-red-700", icon: "text-red-600", fill: "rgb(239 68 68 / 0.16)" },
  purple: { box: "bg-purple-50", edge: "border-purple-100 hover:border-purple-300", on: "border-purple-300", strong: "text-purple-800", title: "text-purple-700", icon: "text-purple-600", fill: "rgb(147 51 234 / 0.16)" },
};

/** Row for the summary cards: side by side when there is room, else two per row, else a list. */
export const StatCards = ({ children }) => (
  <div className="@container mb-6">
    <div className="grid grid-cols-1 @xl:grid-cols-2 gap-3 @5xl:flex">{children}</div>
  </div>
);

/**
 * Summary card. Click = filter the list. The chosen card (`active`) fills with its
 * colour out of the corner icon, opens wider and shows its `details`.
 *   value + format — the big number, counts up
 *   text / peek    — line below; pointing at the card rolls it from text to peek
 *   details        — [[label, value], ...] shown while the card is open
 */
export function StatCard({ tone, icon, title, value = 0, format = String, text, peek, details = [], active, alert, onClick, hint, loading }) {
  const t = TONES[tone];
  const Icon = icon;
  const shown = useCountUp(loading ? 0 : value);
  const long = format(value).length > 13;
  const Box = onClick ? "button" : "div";
  const facts = details.map(([label, v]) => (
    <span key={label} className="block min-w-0">
      <span className="block text-xs text-gray-600">{label}</span>
      <span className="block text-base font-semibold text-gray-900 break-words">{v}</span>
    </span>
  ));

  return (
    <Box
      {...(onClick && { type: "button", onClick, title: hint, "aria-pressed": !!active })}
      className={`group relative flex flex-col justify-start overflow-hidden text-left border rounded-2xl min-w-0 @xl:p-5 ${active ? "p-5" : "px-4 py-3"} @5xl:min-h-36 @5xl:basis-0 shadow-sm
        transition-[flex-grow,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none
        focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2
        ${t.box} ${active ? `${t.on} @5xl:grow-[2.1]` : `${t.edge} @5xl:grow`} ${onClick ? "cursor-pointer" : ""}`}
    >
      {/* Colour that grows out of the corner icon */}
      <span aria-hidden="true" className="absolute -inset-px transition-[clip-path] duration-600 ease-out motion-reduce:transition-none"
        style={{ background: t.fill, clipPath: `circle(${active ? "150%" : "0%"} at calc(100% - 44px) calc(100% - 36px))` }} />
      <span aria-hidden="true" className={`absolute -right-4 -bottom-5 transition duration-500 ease-out motion-safe:group-hover:scale-115 motion-safe:group-hover:-rotate-12
        ${t.icon} opacity-15 group-hover:opacity-30 ${active ? "" : "@max-xl:opacity-5"}`}>
        <Icon className="w-26 h-26" strokeWidth={1.5} />
      </span>

      {/* On phones a closed card is one slim row: name left, number right */}
      <span className={`relative block w-full ${active ? (facts.length ? "@5xl:pr-[45%]" : "") : "@max-xl:grid @max-xl:grid-cols-[minmax(0,1fr)_auto] @max-xl:gap-x-3 @max-xl:items-center"}`}>
        <span className={`flex items-center gap-2 text-sm font-semibold transition-colors duration-300 ${active ? t.strong : t.title}`}>
          <span className="min-w-0">{title}</span>
          {active && <span className="w-4.5 h-4.5 rounded-full bg-white/60 flex items-center justify-center flex-shrink-0"><Check className="w-3 h-3" strokeWidth={3} /></span>}
          {alert && !active && (
            <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
              <span className="motion-safe:animate-ping absolute inset-0 rounded-full bg-red-500 opacity-60" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-red-500" />
            </span>
          )}
        </span>
        {loading ? <span className="block h-8 w-28 mt-3 mb-1 @max-xl:col-start-2 @max-xl:row-start-1 @max-xl:row-span-2 rounded bg-gray-200 animate-pulse" /> : (
          <span className={`block mt-3 mb-1 font-bold break-words leading-tight transition-all duration-300 ${
            active ? `text-gray-900 ${long ? "text-2xl" : "text-3xl"}`
              : `text-gray-900 ${long ? "text-xl" : "text-2xl"} @max-xl:col-start-2 @max-xl:row-start-1 @max-xl:row-span-2 @max-xl:my-0 @max-xl:text-lg`}`}
            style={{ fontVariantNumeric: "tabular-nums" }}>
            {format(shown)}
          </span>
        )}
        {/* Rolls up to one more fact */}
        <span className={`block h-5 overflow-hidden text-sm leading-5 transition-colors duration-300 ${active ? "text-gray-700" : "text-gray-600"}`}>
          {!loading && (
            <span className={`block transition-transform duration-300 ease-out motion-reduce:transition-none ${peek ? "group-hover:-translate-y-5 group-focus-visible:-translate-y-5" : ""}`}>
              <span className="block h-5 truncate">{text}</span>
              {peek && <span className={`block h-5 truncate font-semibold ${active ? t.strong : t.title}`}>{peek}</span>}
            </span>
          )}
        </span>
      </span>

      {facts.length > 0 && (
        <>
          {/* Beside the number when the cards sit in one row */}
          <span aria-hidden={!active} className={`hidden @5xl:flex absolute right-6 inset-y-5 w-[38%] flex-col justify-center gap-3 transition duration-300 motion-reduce:transition-none ${
            active ? "opacity-100 translate-x-0 delay-200" : "opacity-0 translate-x-6 invisible"}`}>{facts}</span>
          {/* Below it on smaller screens */}
          <span aria-hidden={!active} className={`relative grid @5xl:hidden transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none ${
            active ? "grid-rows-[1fr]" : "grid-rows-[0fr] invisible"}`}>
            <span className="overflow-hidden min-h-0 grid grid-cols-2 gap-3"><span className="col-span-2 h-1" />{facts}</span>
          </span>
        </>
      )}
    </Box>
  );
}
