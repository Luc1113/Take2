import { useEffect, useState } from "react";
import { Link } from "react-router";
import * as Tabs from "@radix-ui/react-tabs";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import { MEDIA_EVENTS, type Film, type Photo } from "../../lib/mediaEvents";
import { useCopy } from "../../lib/useContent";

type Selection = { item: Film } | { item: Photo; photos: Photo[] };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
const sectionTitle = "font-['Bebas_Neue'] text-4xl tracking-wide md:text-5xl";

export function Media() {
  const copy = useCopy();
  const [selected, setSelected] = useState<Selection | null>(null);

  return <div className="min-h-screen bg-black text-white">
    <header className="mx-auto max-w-7xl px-5 pt-12 sm:px-6 md:pt-16">
      <h1 className="font-['Bebas_Neue'] text-6xl leading-[0.9] tracking-wide sm:text-7xl md:text-8xl">Photos & <span className="text-red-600">Films</span></h1>
      <div className="mt-6 h-0.5 w-24 bg-red-600" />
    </header>

    <Tabs.Root defaultValue={MEDIA_EVENTS[0].id} className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-6">
      <Tabs.List aria-label="Events" className="grid border border-white/15 sm:grid-cols-3">
        {MEDIA_EVENTS.map((event) => (
          <Tabs.Trigger key={event.id} value={event.id} className={`group flex items-baseline justify-between gap-3 border-b border-white/15 px-4 py-3.5 text-left font-['Oswald'] uppercase tracking-wider text-white/75 transition-colors last:border-b-0 hover:bg-white/10 hover:text-white data-[state=active]:bg-red-600 data-[state=active]:text-white sm:block sm:border-b-0 sm:border-r sm:px-5 sm:py-4 sm:last:border-r-0 ${focusRing}`}>
            <span className="block text-base sm:text-lg">{event.name}</span>
            <span className="block text-sm text-white/65 group-data-[state=active]:text-white">{event.date}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {MEDIA_EVENTS.map((event) => (
        <Tabs.Content key={event.id} value={event.id} className="pt-10 outline-none">
          {event.films.length > 0 && <section className="mb-14">
            <h2 className={sectionTitle}>Videos</h2>
            <div className="mt-5 grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {event.films.map((film) => (
                <button key={film.src} type="button" onClick={() => setSelected({ item: film })} aria-label={`Play video: ${film.title}`} className={`group self-start text-left ${focusRing}`}>
                  <span className="relative block aspect-video overflow-hidden bg-zinc-900">
                    <img src={film.thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-600 shadow-lg transition-transform group-hover:scale-110"><Play className="ml-1 h-6 w-6 fill-white" /></span>
                    <span className="absolute bottom-2 right-2 bg-black/80 px-2 py-0.5 text-sm">{film.duration}</span>
                  </span>
                  <span className="mt-3 block font-['Oswald'] text-lg leading-snug">{film.title}</span>
                </button>
              ))}
            </div>
          </section>}

          <section>
            <h2 className={sectionTitle}>Photos</h2>
            <div className="mt-5 grid grid-flow-dense grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
              {event.photos.map((photo) => (
                <button key={photo.full} type="button" onClick={() => setSelected({ item: photo, photos: event.photos })} aria-label={`View photo: ${photo.alt}`} className={`group relative h-full w-full overflow-hidden bg-zinc-900 ${photo.wide ? "col-span-2 aspect-[8/5]" : "aspect-[4/5]"} ${focusRing}`}>
                  <img src={photo.thumb} alt={photo.alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </button>
              ))}
            </div>
          </section>
        </Tabs.Content>
      ))}
    </Tabs.Root>

    <section className="border-t border-white/10 bg-zinc-950 px-5 py-16 text-center sm:px-6">
      <h2 className="font-['Bebas_Neue'] text-5xl tracking-wide md:text-6xl">Make Your <span className="text-red-600">Next Move.</span></h2>
      <p className="mx-auto mt-3 max-w-lg text-white/65">{copy("mediaNote")}</p>
      <Link to="/build-schedule/" className="mt-7 inline-block bg-red-600 px-8 py-3 font-['Oswald'] text-sm uppercase tracking-[0.15em] transition-colors hover:bg-red-700">Build Your Experience</Link>
    </section>

    {selected && <Viewer selected={selected} onChange={setSelected} />}
  </div>;
}

function Viewer({ selected, onChange }: { selected: Selection; onChange: (next: Selection | null) => void }) {
  const { item } = selected;
  const photos = "photos" in selected ? selected.photos : [];
  const index = item.kind === "photo" ? photos.indexOf(item) : -1;
  const title = item.kind === "photo" ? item.alt : item.title;
  const step = (direction: -1 | 1) => {
    if (index >= 0) onChange({ item: photos[(index + direction + photos.length) % photos.length], photos });
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; opener?.focus({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onChange(null);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const roundButton = "absolute z-10 rounded-full bg-black/70 p-2 text-white hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-white";
  return <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-3 sm:p-8" onClick={() => onChange(null)}>
    <button type="button" autoFocus aria-label="Close" onClick={() => onChange(null)} className={`${roundButton} right-4 top-4`}><X className="h-6 w-6" /></button>
    {item.kind === "photo" ? <>
      <button type="button" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); step(-1); }} className={`${roundButton} left-3 top-1/2 sm:left-6`}><ChevronLeft className="h-6 w-6" /></button>
      <img src={item.full} alt={item.alt} onClick={(event) => event.stopPropagation()} className="max-h-[85vh] max-w-full object-contain" />
      <button type="button" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); step(1); }} className={`${roundButton} right-3 top-1/2 sm:right-6`}><ChevronRight className="h-6 w-6" /></button>
    </> : <video key={item.src} controls autoPlay playsInline preload="metadata" poster={item.thumb} onClick={(event) => event.stopPropagation()} className="max-h-[80vh] w-full max-w-5xl bg-black"><source src={item.src} type="video/mp4" />Your browser does not support video playback.</video>}
    <p className="absolute inset-x-4 bottom-3 text-center text-sm text-white/80 sm:bottom-5">{item.kind === "photo" ? `${index + 1} of ${photos.length}` : item.title}</p>
  </div>;
}
