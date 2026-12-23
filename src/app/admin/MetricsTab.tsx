import { useState } from "react";
import type { DayCounts } from "../../lib/adminApi";
import { newYorkDay, recentDays } from "../../lib/content";
import { PAGES } from "../../lib/metrics";
import { popularCourses } from "../../lib/schedule";
import { latestByEmail } from "../../lib/signups";
import { DAYS_KEPT, type Outreach } from "./outreach";
import { Empty, inputStyle, PageTitle, Problem } from "./ui";

const dayLabel = (day: string, withYear = false) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: withYear ? "numeric" : undefined, timeZone: "UTC" });
const pageViews = (counts: DayCounts | undefined) => PAGES.reduce((total, page) => total + (counts?.[page.id] ?? 0), 0);
const show = (value: number) => value.toLocaleString("en-US");

export function MetricsTab({ outreach }: { outreach: Outreach }) {
  const { data, failed, reload } = outreach;
  const [length, setLength] = useState(30);
  const days = recentDays(length, new Date());
  const isRecent = (date: Date) => newYorkDay(date) >= days[0];
  const signups = data ? latestByEmail(data.signups).filter((item) => isRecent(item.createdAt)).length : 0;
  const schedules = data?.schedules.filter((item) => isRecent(item.createdAt)) ?? [];
  const rows = days.map((day) => ({ day, visits: data?.metrics[day]?.visitors ?? 0, views: pageViews(data?.metrics[day]) }));
  const sum = (pick: (row: (typeof rows)[number]) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const pages = PAGES.map((page) => ({ label: page.label, views: days.reduce((total, day) => total + (data?.metrics[day]?.[page.id] ?? 0), 0) })).sort((a, b) => b.views - a.views);
  const popular = popularCourses(schedules).slice(0, 8);

  return (
    <>
      <PageTitle title="Metrics" note="A visit is one person on one day. Your team's own visits aren't counted.">
        <select aria-label="Time range" value={length} onChange={(event) => setLength(Number(event.target.value))} className={`${inputStyle} w-auto!`}>
          {[7, 30, DAYS_KEPT].map((count) => <option key={count} value={count}>Last {count} days</option>)}
        </select>
      </PageTitle>
      {failed && <div className="mt-6"><Problem onRetry={reload}>The numbers didn&apos;t load. Check your connection.</Problem></div>}
      {!data && !failed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {data && <>
        <dl className="mt-6 grid grid-cols-2 gap-px border border-white/15 bg-white/15 lg:grid-cols-4">
          {[["Visits", sum((row) => row.visits)], ["Page views", sum((row) => row.views)], ["New signups", signups], ["Schedules sent", schedules.length]].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end bg-[#0a0a0a] px-5 py-4">
              <dt className="text-white/75">{label}</dt><dd className="text-3xl font-medium">{show(value as number)}</dd>
            </div>
          ))}
        </dl>
        <VisitsChart rows={rows} />
        <div className="mt-10 grid gap-10 lg:grid-cols-2">
          <Ranking title="Most viewed pages" unit="Views" rows={pages.map((page) => ({ name: page.label, count: page.views }))} />
          {popular.length ? <Ranking title="Most requested courses" unit="Times" rows={popular.map((course) => ({ name: course.name, note: course.category, count: course.count }))} />
            : <section><h2 className="mb-3 text-xl font-medium">Most requested courses</h2><Empty>This fills in as people send schedules.</Empty></section>}
        </div>
      </>}
    </>
  );
}

function VisitsChart({ rows }: { rows: { day: string; visits: number; views: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...rows.map((row) => row.visits));
  if (!highest) return <div className="mt-8"><Empty>No visits counted yet. Counting starts once this version of the site is live.</Empty></div>;
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000].find((size) => highest / size <= 4) ?? 10000;
  const top = Math.ceil(highest / step) * step;
  const lines = Array.from({ length: top / step + 1 }, (_, index) => index * step);
  const labelEvery = Math.ceil(rows.length / 5);
  const shown = active === null ? null : rows[active];

  return (
    <section className="mt-10">
      <h2 className="text-xl font-medium">Visits per day</h2>
      <div className="relative mt-4 pl-10">
        <div className="relative h-56" onPointerLeave={() => setActive(null)}>
          {lines.map((value) => (
            <div key={value} style={{ bottom: `${(value / top) * 100}%` }} className={`pointer-events-none absolute inset-x-0 border-t ${value ? "border-white/10" : "border-white/35"}`}>
              <span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-sm text-white/65">{show(value)}</span>
            </div>
          ))}
          <div className="absolute inset-0 flex items-end">
            {rows.map((row, index) => (
              <button key={row.day} type="button" tabIndex={-1} aria-hidden="true" onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)} className="flex h-full flex-1 cursor-default items-end justify-center px-px">
                <span style={{ height: `${(row.visits / top) * 100}%` }} className={`block w-full max-w-6 rounded-t transition-opacity ${active !== null && active !== index ? "bg-red-600 opacity-50" : "bg-red-600"}`} />
              </button>
            ))}
          </div>
          {shown && active !== null && (
            <div style={{ left: `${((active + 0.5) / rows.length) * 100}%` }} className={`pointer-events-none absolute top-0 z-10 whitespace-nowrap border border-white/25 bg-black px-3 py-2 shadow-xl ${active < rows.length * 0.15 ? "" : active > rows.length * 0.85 ? "-translate-x-full" : "-translate-x-1/2"}`}>
              <p className="font-medium">{show(shown.visits)} {shown.visits === 1 ? "visit" : "visits"}</p>
              <p className="text-sm text-white/75">{dayLabel(shown.day)} · {show(shown.views)} page views</p>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="mt-2 flex text-sm text-white/65">
          {rows.map((row, index) => <span key={row.day} className="relative h-5 flex-1">{index % labelEvery === 0 && <span className="absolute left-0 whitespace-nowrap">{dayLabel(row.day)}</span>}</span>)}
        </div>
      </div>
      <details className="mt-4">
        <summary className="w-fit cursor-pointer text-red-400 underline underline-offset-4">Show as a table</summary>
        <div className="mt-3 max-h-80 max-w-md overflow-y-auto border border-white/15">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-[#111]"><tr>{["Day", "Visits", "Page views"].map((label) => <th key={label} scope="col" className="px-4 py-2 font-medium">{label}</th>)}</tr></thead>
            <tbody>{[...rows].reverse().map((row) => <tr key={row.day} className="border-t border-white/10"><td className="px-4 py-2">{dayLabel(row.day, true)}</td><td className="px-4 py-2 tabular-nums">{show(row.visits)}</td><td className="px-4 py-2 tabular-nums">{show(row.views)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Ranking({ title, unit, rows }: { title: string; unit: string; rows: { name: string; note?: string; count: number }[] }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-xl font-medium">{title}</h2>
      <table className="w-full border border-white/15 text-left">
        <thead className="bg-[#0a0a0a] text-white/70"><tr><th scope="col" className="px-4 py-2.5 font-medium">Name</th><th scope="col" className="px-4 py-2.5 text-right font-medium">{unit}</th></tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={`${row.name}${row.note ?? ""}`} className="border-t border-white/10">
            <td className="break-words px-4 py-2.5">{row.name}{row.note && <span className="text-white/65"> · {row.note}</span>}</td>
            <td className="px-4 py-2.5 text-right tabular-nums">{show(row.count)}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}
