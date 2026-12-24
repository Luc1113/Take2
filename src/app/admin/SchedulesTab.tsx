import { useState } from "react";
import { CalendarDays, ChevronDown, List, Search } from "lucide-react";
import { removeSchedule, setScheduleStatus } from "../../lib/adminApi";
import { formatTime } from "../../lib/calendar";
import { colorBar } from "../../lib/content";
import { hoursLabel, planByDay, STATUSES, trainingMinutes, type Status, type Submission } from "../../lib/schedule";
import { useCatalog } from "../../lib/useContent";
import { shortDate, type Outreach } from "./outreach";
import { ConfirmButton, Empty, inputStyle, PageTitle, Problem } from "./ui";
import { WeekView } from "./WeekView";

const STATUS_DOT: Record<Status, string> = { new: "bg-red-500", contacted: "bg-amber-400", booked: "bg-emerald-400", closed: "bg-white/40" };

const viewButton = (active: boolean) => `inline-flex h-10 items-center gap-2 border border-white/20 px-3.5 transition-colors ${active ? "bg-white text-black" : "text-white/75 hover:text-white"}`;

export function SchedulesTab({ outreach }: { outreach: Outreach }) {
  const { data, failed, reload, update } = outreach;
  const [status, setStatus] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The calendar needs room, so phones start on the list.
  const [isCalendar, setIsCalendar] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const { data: catalog } = useCatalog();
  const colorOf = (category: string) => colorBar(catalog?.categories.find((item) => item.name === category)?.color);
  const all = data?.schedules ?? [];
  const search = query.trim().toLowerCase();
  const visible = all.filter((item) => (status === "all" || item.status === status) && `${item.firstName} ${item.lastName} ${item.studio} ${item.email}`.toLowerCase().includes(search));

  const handleStatus = async (item: Submission, next: Status) => {
    const put = (value: Status) => update({ schedules: all.map((entry) => (entry.id === item.id ? { ...entry, status: value } : entry)) });
    setProblem(null);
    put(next);
    try {
      await setScheduleStatus(item.id, next);
    } catch {
      put(item.status);
      setProblem(`Couldn't change the status for ${item.firstName} ${item.lastName}. Please try again.`);
    }
  };
  const handleRemove = async (item: Submission) => {
    setProblem(null);
    try {
      await removeSchedule(item.id);
      update({ schedules: all.filter((entry) => entry.id !== item.id) });
    } catch {
      setProblem(`Couldn't remove the schedule from ${item.firstName} ${item.lastName}. Please try again.`);
    }
  };

  return (
    <>
      <PageTitle title="Submitted Schedules" note="Plans people sent from Build Your Experience." />
      {(problem || failed) && <div className="mt-6"><Problem onRetry={failed ? reload : undefined}>{problem ?? "The schedules didn't load. Check your connection."}</Problem></div>}
      {!data && !failed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {data && !all.length && <div className="mt-8"><Empty>No schedules yet. They&apos;ll show up here when someone sends one from Build Your Experience.</Empty></div>}
      {all.length > 0 && <>
        <div className="mt-6 flex flex-wrap gap-3">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
            <input type="search" aria-label="Search schedules" placeholder="Search name, studio or email" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputStyle} pl-10`} />
          </div>
          <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as Status | "all")} className={`${inputStyle} w-auto!`}>
            <option value="all">All statuses ({all.length})</option>
            {STATUSES.map(({ id, label }) => <option key={id} value={id}>{label} ({all.filter((item) => item.status === id).length})</option>)}
          </select>
        </div>
        {!visible.length && <p className="mt-6 text-white/75">No schedules match.</p>}
        <ul className="mt-6 space-y-3">
          {visible.map((item) => {
            const isOpen = openId === item.id;
            const name = `${item.firstName} ${item.lastName}`;
            const classes = item.items.filter((entry) => entry.kind === "class").length;
            return (
              <li key={item.id} className="border border-white/15">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : item.id)} className="flex min-w-0 flex-1 basis-60 items-start gap-3 text-left">
                    <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-red-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    <span className="min-w-0">
                      <span className="block break-words font-medium">{name}{item.studio && `, ${item.studio}`}</span>
                      <span className="block text-white/70">{classes} {classes === 1 ? "class" : "classes"}, {hoursLabel(trainingMinutes(item.items))} · {shortDate(item.createdAt)}</span>
                    </span>
                  </button>
                  <label className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[item.status]}`} />
                    <span className="sr-only">Status for {name}</span>
                    <select value={item.status} onChange={(event) => handleStatus(item, event.target.value as Status)} className={`${inputStyle} w-36!`}>
                      {STATUSES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </select>
                  </label>
                </div>
                {isOpen && (
                  <div className="border-t border-white/15 p-4 sm:p-5">
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                      <a href={`mailto:${item.email}?subject=${encodeURIComponent("Your Take 2 intensive")}`} className="break-all text-red-400 underline underline-offset-4">{item.email}</a>
                      {item.phone && <a href={`tel:${item.phone.replace(/[^\d+]/g, "")}`} className="text-red-400 underline underline-offset-4">{item.phone}</a>}
                    </div>
                    {item.message && <p className="mt-4 max-w-3xl whitespace-pre-wrap break-words border-l-2 border-white/30 pl-4 leading-7 text-white/85">{item.message}</p>}
                    <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-white/70">Submitted {item.createdAt.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })}</p>
                      <div role="group" aria-label="Schedule view" className="flex">
                        <button type="button" aria-pressed={isCalendar} onClick={() => setIsCalendar(true)} className={viewButton(isCalendar)}><CalendarDays className="h-4 w-4" />As submitted</button>
                        <button type="button" aria-pressed={!isCalendar} onClick={() => setIsCalendar(false)} className={`${viewButton(!isCalendar)} -ml-px`}><List className="h-4 w-4" />List</button>
                      </div>
                    </div>
                    {isCalendar && <WeekView items={item.items} colorOf={colorOf} />}
                    {!isCalendar && <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
                      {planByDay(item.items).map(({ day, items }) => (
                        <section key={day}>
                          <h3 className="border-b border-white/15 pb-1.5 font-medium">{day}</h3>
                          <ul className="mt-2 space-y-2.5">
                            {items.map((entry, index) => (
                              <li key={index} className={entry.kind === "break" ? "text-white/60" : ""}>
                                <span className="block">{entry.name}{entry.category && <span className="text-white/65"> · {entry.category}</span>}</span>
                                <span className="block text-sm text-white/70">{formatTime(entry.start)} – {formatTime(entry.start + entry.length)}{entry.levels.length > 0 && ` · ${entry.levels.join(", ")}`}</span>
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>}
                    <div className="mt-6 border-t border-white/15 pt-3 text-right"><ConfirmButton label="Remove" confirmLabel="Remove for good" ariaLabel={`Remove schedule from ${name}`} onConfirm={() => handleRemove(item)} /></div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </>}
    </>
  );
}
