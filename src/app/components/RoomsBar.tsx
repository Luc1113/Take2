import { useState } from "react";
import { Plus, X } from "lucide-react";
import { MAX_ROOMS, type Room } from "../../lib/rooms";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
const smallButton = `inline-flex h-10 shrink-0 items-center gap-2 px-3.5 text-sm font-medium transition-colors ${focusRing}`;

type Props = { rooms: Room[]; names: string[]; countIn: (id: string) => number; onAdd: () => void; onRename: (id: string, name: string) => void; onRemove: (id: string) => void };

/** Adds, names and removes the rooms that run at the same time. With one room it's only a button. */
export function RoomsBar({ rooms, names, countIn, onAdd, onRename, onRemove }: Props) {
  const [removing, setRemoving] = useState<string | null>(null);
  const asking = rooms.findIndex(({ id }) => id === removing);
  const isOnly = rooms.length === 1;

  const handleRemove = (id: string) => {
    if (countIn(id)) setRemoving(id);
    else onRemove(id);
  };

  return (
    <div className="border border-white/15 bg-[#0a0a0a] p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {!isOnly && rooms.map((room, index) => (
          <div key={room.id} className="flex h-10 min-w-0 flex-1 basis-36 items-center border border-white/20 bg-black focus-within:border-red-600">
            <input aria-label={`Name of room ${index + 1}`} value={room.name} maxLength={30} placeholder={names[index]} onChange={(event) => onRename(room.id, event.target.value)} className="h-full w-full min-w-0 bg-transparent pl-3 text-base text-white outline-none placeholder:text-white/50 xl:text-sm" />
            <button type="button" aria-label={`Remove ${names[index]}`} onClick={() => handleRemove(room.id)} className={`grid h-full w-9 shrink-0 place-items-center text-white/60 transition-colors hover:text-red-400 ${focusRing}`}><X className="h-4 w-4" /></button>
          </div>
        ))}
        {rooms.length < MAX_ROOMS && <button type="button" onClick={onAdd} className={`${smallButton} border border-white/25 text-white hover:border-white/60`}><Plus className="h-4 w-4" />Add a room</button>}
        {isOnly && <p className="min-w-0 flex-1 basis-48 text-sm leading-5 text-white/65">Using more than one room? Schedule classes side by side.</p>}
      </div>
      {asking >= 0 && (
        <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3 text-sm">
          <p>Remove {names[asking]} and the {countIn(removing!) === 1 ? "one thing" : `${countIn(removing!)} things`} scheduled in it?</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setRemoving(null)} className={`${smallButton} border border-white/25 hover:border-white/60`}>Keep</button>
            <button type="button" onClick={() => { onRemove(removing!); setRemoving(null); }} className={`${smallButton} bg-red-600 hover:bg-red-700`}>Remove</button>
          </div>
        </div>
      )}
    </div>
  );
}
