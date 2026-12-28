import { blockBox, DAY_END, DAY_START, formatHour, formatTime, GRID_HEIGHT, HOUR_MARKS, markTop } from "../../lib/calendar";
import { DAYS, planRooms, type PlanItem } from "../../lib/schedule";

const line = "border-white/10";

/** The same week calendar people build their schedule on, without the editing. Rooms sit side by side within each day. */
export function WeekView({ items, colorOf }: { items: PlanItem[]; colorOf: (category: string) => string }) {
  const onGrid = items.filter((item) => item.length > 0 && item.start >= DAY_START && item.start + item.length <= DAY_END);
  const named = planRooms(items);
  const rooms = named.length > 1 ? named : [null]; // null: one room, so nothing to tell apart
  return (
    <div tabIndex={0} role="region" aria-label="Week calendar" className={`overflow-x-auto overflow-y-hidden border ${line} bg-[#070707]`}>
      <div className="flex" style={{ minWidth: 56 + DAYS.length * (rooms.length > 1 ? rooms.length * 104 : 120) }}>
        <div className={`sticky left-0 z-10 w-14 shrink-0 border-r ${line} bg-[#070707]`}>
          <div className={`${rooms.length > 1 ? "h-[82px]" : "h-[52px]"} border-b ${line}`} />
          <div className="relative" style={{ height: GRID_HEIGHT }}>
            {HOUR_MARKS.map((mark) => (
              <p key={mark} style={{ top: markTop(mark) }} className={`absolute right-1.5 text-xs text-white/60 ${mark === DAY_START ? "translate-y-0.5" : mark === DAY_END ? "-translate-y-full" : "-translate-y-1/2"}`}>{formatHour(mark)}</p>
            ))}
          </div>
        </div>
        {DAYS.map((day) => {
          const entries = onGrid.filter((item) => item.day === day).sort((a, b) => a.start - b.start);
          const classes = entries.filter((item) => item.kind === "class").length;
          return (
            <section key={day} aria-label={day} className={`min-w-0 flex-1 basis-0 border-r last:border-r-0 ${rooms.length > 1 ? "border-white/30" : line}`}>
              <div className={`h-[52px] border-b ${line} bg-white/[0.035] px-2 py-1.5 text-center`}>
                <h3 className="font-['Oswald'] uppercase leading-5 tracking-wider">{day.slice(0, 3)}</h3>
                <p className="text-xs text-white/60">{classes} {classes === 1 ? "class" : "classes"}</p>
              </div>
              <div className="flex">
                {rooms.map((room) => (
                  <div key={room} className={`min-w-0 flex-1 basis-0 border-r ${line} last:border-r-0`}>
                    {room && <h4 title={room} className={`h-[30px] truncate border-b ${line} bg-white/[0.035] px-1.5 text-center text-xs leading-[29px] text-white/75`}>{room}</h4>}
                    <div className="relative" style={{ height: GRID_HEIGHT }}>
                      {HOUR_MARKS.map((mark) => <div key={mark} style={{ top: markTop(mark) }} className="pointer-events-none absolute inset-x-0 border-t border-white/[0.05]" />)}
                      {entries.filter((item) => room === null || item.room === room).map((item, index) => <Block key={index} item={item} color={colorOf(item.category)} />)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Block({ item, color }: { item: PlanItem; color: string }) {
  const times = `${formatTime(item.start)} – ${formatTime(item.start + item.length)}`;
  const isShort = item.length < 30;
  const title = [item.name, item.category, item.room, times, item.levels.join(", ")].filter(Boolean).join("\n");
  if (item.kind === "break") {
    return (
      <div title={title} style={blockBox(item.start, item.length)} className="absolute inset-x-1 flex flex-col justify-center overflow-hidden border border-amber-500/40 bg-[#17110a] px-1.5 leading-tight">
        <p className={`truncate font-medium text-amber-400 ${isShort ? "text-[10px] leading-none" : "text-xs"}`}>{item.name}{isShort && ` · ${item.length} min`}</p>
        {!isShort && <p className="truncate text-[11px] text-white/70">{formatTime(item.start)}</p>}
      </div>
    );
  }
  return (
    <div title={title} style={blockBox(item.start, item.length)} className="absolute inset-x-1 flex flex-col justify-center overflow-hidden border border-white/10 bg-[#151013] pl-3 pr-1.5 leading-tight">
      <span className={`absolute inset-y-0 left-0 w-1 ${color}`} />
      {!isShort && <p className="truncate text-[11px] font-medium text-red-400">{formatTime(item.start)}</p>}
      <p className={`font-['Oswald'] text-[13px] leading-tight ${item.length >= 60 ? "line-clamp-2" : "truncate"}`}>{item.name}</p>
      {item.length >= 60 && item.levels.length > 0 && <p className="truncate text-[11px] text-white/65">{item.levels.join(" / ")}</p>}
    </div>
  );
}
