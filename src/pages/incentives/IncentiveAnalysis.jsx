// Analysis tab of the Incentives module. One question per card, plain words.
//   everyone    → waiting now, month by month, stages, how fast incentives are paid
//   all + team  → also top performers and who is up/down (their team for managers)
//   all         → also payment methods
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowUpDown, CalendarRange, CreditCard, Hourglass, PieChart, Timer, Trophy } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import { incentiveApi, INCENTIVE_CHANGED_EVENT } from "./incentiveUtils";
import { Panel, Segmented } from "./IncentiveParts";
import {
  GrowthArrows, MethodRing, MonthHills, PaySpeed, StageRing, TopPerformers, WaitingTrack, daysText, shortMoney, zoneColor,
} from "./IncentiveCharts";

const PERIODS = [
  { key: "overall", label: "Overall", now: "in total" },
  { key: "this_month", label: "This month", now: "this month", before: "last month", same: "in the same days of last month" },
  { key: "last_month", label: "Last month", now: "last month", before: "the month before" },
  { key: "this_quarter", label: "This quarter", now: "this quarter", before: "last quarter", same: "in the same days of last quarter" },
  { key: "this_year", label: "This year", now: "this year", before: "last year", same: "in the same days of last year" },
];

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const lastDay = (iso) => new Date(new Date(iso).getTime() - 1); // ranges end just before `to`
const dayText = (d) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

const Empty = ({ children }) => <p className="text-sm text-gray-500 py-8 text-center">{children}</p>;

export default function IncentiveAnalysis({ salesPerson, personLabel, onPickPerson, onOpenList }) {
  const navigate = useNavigate();
  const { tenantSlug } = useParams();
  const [period, setPeriod] = useState("overall");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    incentiveApi("get", "/insights", null, { period, salesPerson: salesPerson || undefined, tz: new Date().getTimezoneOffset() })
      .then((d) => { if (!cancelled) { setData(d); setError(""); } })
      .catch((err) => { if (!cancelled) setError(err.response?.data?.message || "Could not load the analysis"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period, salesPerson, reload]);

  useEffect(() => {
    const on = () => setReload((r) => r + 1);
    window.addEventListener(INCENTIVE_CHANGED_EVENT, on);
    return () => window.removeEventListener(INCENTIVE_CHANGED_EVENT, on);
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-72 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>
      </div>
    );
  }
  if (error) return <div className="bg-white rounded-xl shadow-sm border border-gray-200 py-10 text-center text-red-600">{error}</div>;
  if (!data) return null;

  const cur = data.currency;
  const fmt = (n) => shortMoney(cur, n);
  const own = data.scope === "own";
  const P = PERIODS.find((p) => p.key === data.period) || PERIODS[0];
  const { waiting, earned, range, speed, growth, top } = data;
  const when = range ? ` ${P.now}` : ""; // "paid this month" / just "paid"
  const who = personLabel && personLabel !== "—" ? personLabel : "This person";
  const diff = Math.round((earned.now - (earned.before || 0)) * 100) / 100;

  // "1 Dec – 15 Dec compared with 1 Nov – 15 Nov": an unfinished period is compared day for day
  const compared = range && `${dayText(new Date(range.from))} – ${dayText(new Date(Math.min(lastDay(range.to), new Date())))} compared with ${dayText(new Date(range.prevFrom))} – ${dayText(lastDay(range.prevTo))}`;

  const waitingTitle = waiting.count === 0
    ? "Nothing is waiting. All incentives are paid or on hold."
    : own ? `${fmt(waiting.amount)} is on its way to you`
    : data.onePerson ? `${fmt(waiting.amount)} is waiting to be paid to ${who}`
    : `${fmt(waiting.amount)} is waiting to be paid to the team`;

  return (
    <div className={`space-y-6 ${loading ? "opacity-60" : ""} transition-opacity`}>
      <Panel
        icon={Hourglass}
        title={waitingTitle}
        hint={waiting.count ? "Right now. Each circle is one incentive: bigger means more money, further right means waiting longer." : undefined}
      >
        {waiting.count > 0 && (
          <>
            <WaitingTrack waiting={waiting} currency={cur} showPerson={!data.onePerson} onOpen={(id) => navigate(`/${tenantSlug}/incentives/${id}`)} />
            <div className="flex items-center justify-between mt-5 mb-1">
              <p className="text-sm font-semibold text-gray-800">Longest waiting</p>
              <button onClick={() => onOpenList({ status: "pending", sort: "oldest" })} className="text-sm text-blue-600 hover:underline">
                See all {waiting.count}
              </button>
            </div>
            <ul className="divide-y divide-gray-100">
              {waiting.items.slice(0, 3).map((i) => (
                <li key={i._id}>
                  <button onClick={() => navigate(`/${tenantSlug}/incentives/${i._id}`)}
                    className="w-full flex items-center gap-3 py-2.5 text-sm text-left hover:bg-gray-50">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: zoneColor(i.zone) }} />
                    <span className="flex-1 min-w-0">
                      {data.onePerson
                        ? <span className="font-medium text-gray-800">Invoice #{i.invoiceNumber}</span>
                        : <><span className="font-medium text-gray-800 block truncate">{i.salesPerson}</span><span className="text-xs text-gray-500">Invoice #{i.invoiceNumber}</span></>}
                    </span>
                    <span className="text-gray-700 whitespace-nowrap">{fmt(i.amount)}</span>
                    <span className="w-20 text-right font-semibold text-gray-900 whitespace-nowrap">{daysText(i.days)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {/* Everything below follows the period */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 sm:p-4">
        <Segmented options={PERIODS} value={period} onChange={setPeriod} label="Period" />
      </div>

      <Panel
        icon={CalendarRange}
        title={`${own ? "You" : data.onePerson ? who : "The team"} earned ${fmt(earned.now)} ${P.now}`}
        hint={range
          ? `${diff === 0 ? `Same as ${P.before}` : `${fmt(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than ${P.before}`} (${compared})`
          : `Month by month, last ${data.months.length} months`}
      >
        {data.months.some((m) => m.amount > 0)
          ? <MonthHills months={data.months} currency={cur} />
          : <Empty>Nothing earned in the last {data.months.length} months</Empty>}
      </Panel>

      {/* Two per row; an odd last card takes the full row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:[&>*:last-child:nth-child(odd)]:col-span-2">
        {top && (
          <Panel icon={Trophy} title="Top performers" hint={`Sales from invoices clients paid${when}`}>
            {top.length
              ? <TopPerformers rows={top} currency={cur} onPick={onPickPerson} />
              : <Empty>Nobody earned an incentive in this time</Empty>}
          </Panel>
        )}

        {growth && (
          <Panel icon={ArrowUpDown} title="Who is going up or down?" hint={compared}>
            {growth.length
              ? <GrowthArrows rows={growth} currency={cur} onPick={onPickPerson} />
              : <Empty>Nobody earned an incentive in this time</Empty>}
          </Panel>
        )}

        <Panel icon={PieChart} title="Where is the incentive money now?" hint={`${range ? `For invoices paid${when}` : "For all paid invoices"}. Click a stage to see its incentives.`}>
          <StageRing stages={data.stages} currency={cur}
            onOpen={(status) => onOpenList({ status, ...(range && { from: ymd(new Date(range.from)), to: ymd(lastDay(range.to)) }) })} />
        </Panel>

        {data.scope === "all" && (
          <Panel icon={CreditCard} title="Which payment method do we use most?" hint={`For incentives paid out${when}. A bigger part of the ring means it was used more often.`}>
            {data.methods.length ? <MethodRing methods={data.methods} currency={cur} /> : <Empty>Nothing was paid out{when}</Empty>}
          </Panel>
        )}

        <Panel icon={Timer} title={own ? "How fast do you get paid?" : "How fast do we pay?"} hint={`Days from the client paying the invoice to ${own ? "you" : "the sales person"} getting the incentive${range ? `, for incentives paid out ${P.now}` : ""}`}>
          {speed.count
            ? <PaySpeed speed={speed} compareText={P.same ? P.same.replace("in ", "") : P.before} showPerson={!data.onePerson} onOpen={(id) => navigate(`/${tenantSlug}/incentives/${id}`)} />
            : <Empty>Nothing was paid out{when}</Empty>}
        </Panel>
      </div>
    </div>
  );
}
