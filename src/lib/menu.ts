// How the admin menu is put together. No Firebase or React in here.

type Group<T> = { name: string; tabs: T[] };

/** Moves favorites up into the first group, so each tab shows once. Groups left empty are dropped. */
export function arrangeMenu<T extends { id: string }>([first, ...rest]: Group<T>[], favorites: string[]): Group<T>[] {
  const others = rest.flatMap((group) => group.tabs);
  const starred = favorites.flatMap((id) => others.find((tab) => tab.id === id) ?? []);
  return [
    { ...first, tabs: [...first.tabs, ...starred] },
    ...rest.map((group) => ({ ...group, tabs: group.tabs.filter((tab) => !starred.includes(tab)) })).filter((group) => group.tabs.length),
  ];
}

export const toggleFavorite = (favorites: string[], id: string) =>
  favorites.includes(id) ? favorites.filter((entry) => entry !== id) : [...favorites, id];
