import { useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { saveFavorites, type AdminUser } from "../../lib/adminApi";
import { toggleFavorite } from "../../lib/menu";
import { PageTitle, Problem } from "./ui";

/** Saves each change right away. Saves wait for each other, so the last click always wins. */
export function useFavorites(me: AdminUser) {
  const [ids, setIds] = useState(me.favorites);
  const [failed, setFailed] = useState(false);
  const queue = useRef(Promise.resolve());
  const save = (next: string[]) => {
    setIds(next);
    queue.current = queue.current.then(() => saveFavorites(me.email, next)).then(() => setFailed(false), () => setFailed(true));
  };
  return { ids, failed, toggle: (id: string) => save(toggleFavorite(ids, id)), retry: () => save(ids) };
}
export type Favorites = ReturnType<typeof useFavorites>;

type Choice = { name: string; tabs: { id: string; label: string; icon: LucideIcon }[] };

export function FavoritesTab({ favorites, groups }: { favorites: Favorites; groups: Choice[] }) {
  return (
    <>
      <PageTitle title="Edit Favorites" note="Pick the tabs you use most and they move to the top of your menu, under Favorites. This only changes your own menu." />
      {favorites.failed && <div className="mt-6"><Problem onRetry={favorites.retry}>Your favorites weren&apos;t saved. Check your connection.</Problem></div>}
      <div className="mt-8 grid max-w-3xl gap-8 sm:grid-cols-2">
        {groups.map((group) => (
          <fieldset key={group.name}>
            <legend className="mb-2 text-xl font-medium">{group.name}</legend>
            <div className="divide-y divide-white/10 border border-white/15">
              {group.tabs.map((tab) => (
                <label key={tab.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-white/5">
                  <input type="checkbox" checked={favorites.ids.includes(tab.id)} onChange={() => favorites.toggle(tab.id)} className="h-5 w-5 shrink-0 accent-red-600" />
                  <tab.icon className="h-5 w-5 shrink-0 text-white/70" />
                  {tab.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </>
  );
}
