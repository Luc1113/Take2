import type { ReactNode } from "react";
import { Link } from "react-router";
import { eventLabels, isEventUpcoming, recentDays } from "../../lib/content";
import { hoursLabel, trainingMinutes } from "../../lib/schedule";
import { latestByEmail } from "../../lib/signups";
import { useGeneral } from "../../lib/useContent";
import { shortDate, type Outreach } from "./outreach";
import { Empty, PageTitle, Problem } from "./ui";

export function DashboardTab({ outreach, name }: { outreach: Outreach; name: string }) {
  const { data: general } = useGeneral();
  const { data, failed, reload } = outreach;
  const people = data ? latestByEmail(data.signups) : [];
  const waiting = data?.schedules.filter((item) => item.status === "new") ?? [];
  const week = recentDays(7, new Date());
  const visits = data ? week.reduce((total, day) => total + (data.metrics[day]?.visitors ?? 0), 0) : 0;
  const upcoming = general && isEventUpcoming(general, new Date());

  return (
    <>
      <PageTitle title="Dashboard" note={`Hi ${name.split(" ")[0]}. Here's what's happening.`} />
      {(general?.offline || general?.pauseSchedules) && <div className="mt-6"><Problem>
        {general.offline ? "The site is offline. Visitors see a Back Soon page." : "New schedules are paused, so visitors can't send one."}{" "}
        <Link to="#general" className="underline underline-offset-4">Change it</Link>
      </Problem></div>}
      {failed && <div className="mt-6"><Problem onRetry={reload}>The latest numbers didn&apos;t load.</Problem></div>}
      {!data && !failed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {data && <>
        <div className="mt-6 grid gap-px border border-white/15 bg-white/15 sm:grid-cols-3">
          <Figure to="#schedules" value={waiting.length} label={waiting.length === 1 ? "new schedule" : "new schedules"} />
          <Figure to="#mailing-list" value={people.length} label={people.length === 1 ? "person on the mailing list" : "people on the mailing list"} />
          <Figure to="#metrics" value={visits} label={visits === 1 ? "visit in the last 7 days" : "visits in the last 7 days"} />
        </div>
        <p className="mt-4 border border-white/15 px-4 py-3.5">
          <span className="text-white/70">Next event: </span>
          {upcoming ? `${general.eventName}, ${eventLabels(general).date}, ${eventLabels(general).time}` : "none showing on the homepage"}.{" "}
          <Link to="#general" className="text-red-400 underline underline-offset-4">Change it</Link>
        </p>
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <Recent title="Latest schedules" to="#schedules" empty="No schedules yet. They'll show up here when someone sends one from Build Your Experience."
            rows={data.schedules.slice(0, 5).map((item) => ({ id: item.id, main: `${item.firstName} ${item.lastName}`, detail: [item.studio, hoursLabel(trainingMinutes(item.items))].filter(Boolean).join(" · "), date: item.createdAt }))} />
          <Recent title="Latest signups" to="#mailing-list" empty="No signups yet. They'll show up here as people join from the homepage."
            rows={people.slice(0, 5).map((item) => ({ id: item.id, main: `${item.firstName} ${item.lastName}`, detail: item.email, date: item.createdAt }))} />
        </div>
      </>}
    </>
  );
}

function Figure({ to, value, label }: { to: string; value: number; label: string }) {
  return (
    <Link to={to} className="block bg-[#0a0a0a] px-5 py-5 transition-colors hover:bg-[#171717]">
      <span className="text-4xl font-medium">{value.toLocaleString("en-US")}</span>
      <span className="mt-1 block text-white/75">{label}</span>
    </Link>
  );
}

function Recent({ title, to, empty, rows }: { title: string; to: string; empty: ReactNode; rows: { id: string; main: string; detail: string; date: Date }[] }) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-medium">{title}</h2>
        {rows.length > 0 && <Link to={to} className="text-red-400 underline underline-offset-4">See all</Link>}
      </div>
      {!rows.length ? <Empty>{empty}</Empty> : (
        <ul className="divide-y divide-white/10 border border-white/15">
          {rows.map((row) => (
            <li key={row.id} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <div className="min-w-0"><p className="truncate font-medium">{row.main}</p><p className="truncate text-white/70">{row.detail}</p></div>
              <p className="shrink-0 text-sm text-white/65">{shortDate(row.date)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
