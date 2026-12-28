import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import * as Tabs from "@radix-ui/react-tabs";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import { EventPhotos } from "../components/EventPhotos";
import { shortEventDate, videoSrc, videoStill, visibleEvents, type Photo, type Video } from "../../lib/media";
import { photoUrl } from "../../lib/mediaEvents";
import { useCopy, useMedia } from "../../lib/useContent";

type Selection = { video: Video } | { photos: Photo[]; index: number };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500";
// The part after # in the address, so /media/#find-your-media opens that tab.
const FIND = "find-your-media";
const OLD_FIND = "find-your-event"; // Its first name. Links with it may already be in parents' inboxes.
const viewTab = `-mb-px border-b-2 border-transparent pb-2.5 font-['Bebas_Neue'] text-3xl leading-none tracking-wide text-white/65 transition-colors hover:text-white data-[state=active]:border-red-600 data-[state=active]:text-white md:text-4xl ${focusRing}`;
const sectionTitle = "font-['Bebas_Neue'] text-4xl tracking-wide md:text-5xl";

export function Media() {
  const copy = useCopy();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const view = hash === `#${FIND}` || hash === `#${OLD_FIND}` ? FIND : "featured";
  const saved = useMedia();
  const events = visibleEvents(saved ?? []);
  const [tab, setTab] = useState("");
  const active = events.some((event) => event.id === tab) ? tab : events[0]?.id;
  const [selected, setSelected] = useState<Selection | null>(null);

  return <div className="min-h-screen bg-black text-white">
    <header className="mx-auto max-w-7xl px-5 pt-12 sm:px-6 md:pt-16">
      <h1 className="font-['Bebas_Neue'] text-6xl leading-[0.9] tracking-wide sm:text-7xl md:text-8xl">Photos & <span className="text-red-600">Films</span></h1>
    </header>

    {/* Manual, because otherwise coming back to the window with the other tab focused would undo a link to this one. */}
    <Tabs.Root activationMode="manual" value={view} onValueChange={(next) => navigate({ hash: next === FIND ? FIND : "" }, { replace: true })}>
      <div className="mx-auto max-w-7xl px-5 pt-8 sm:px-6 md:pt-10">
        <Tabs.List aria-label="Media" className="flex gap-x-7 border-b border-white/15 sm:gap-x-10">
          <Tabs.Trigger value="featured" className={viewTab}>Featured</Tabs.Trigger>
          <Tabs.Trigger value={FIND} className={viewTab}>Find Your Media</Tabs.Trigger>
        </Tabs.List>
      </div>

      <Tabs.Content value="featured" className="outline-none">
        {!events.length && <p role="status" className="mx-auto min-h-[50vh] max-w-7xl px-5 pt-10 text-lg text-white/65 sm:px-6">{saved ? "New photos and films are on the way." : "Loading..."}</p>}
        {events.length > 0 && <Tabs.Root value={active} onValueChange={setTab} className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-6">
          <Tabs.List aria-label="Events" className="flex flex-col gap-px border border-white/15 bg-white/15 sm:flex-row sm:flex-wrap">
            {events.map((event) => (
              <Tabs.Trigger key={event.id} value={event.id} className={`group flex items-baseline justify-between gap-3 bg-black px-4 py-3.5 text-left font-['Oswald'] uppercase tracking-wider text-white/75 transition-colors hover:bg-[#1a1a1a] hover:text-white data-[state=active]:bg-red-600 data-[state=active]:text-white sm:block sm:min-w-0 sm:flex-1 sm:basis-52 sm:px-5 sm:py-4 ${focusRing}`}>
                <span className="block min-w-0 break-words text-base sm:text-lg">{event.name}</span>
                <span className="block shrink-0 text-sm text-white/65 group-data-[state=active]:text-white">{shortEventDate(event.date)}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {events.map((event) => (
            <Tabs.Content key={event.id} value={event.id} className="pt-10 outline-none">
              {event.videos.length > 0 && <section className="mb-14">
                <h2 className={sectionTitle}>Videos</h2>
                <div className="mt-5 grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                  {event.videos.map((video) => (
                    <button key={videoSrc(video)} type="button" onClick={() => setSelected({ video })} aria-label={`Play video: ${video.title}`} className={`group self-start text-left ${focusRing}`}>
                      <span className="relative block aspect-video overflow-hidden bg-zinc-900">
                        <img src={videoStill(video)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-600 shadow-lg transition-transform group-hover:scale-110"><Play className="ml-1 h-6 w-6 fill-white" /></span>
                        {video.duration && <span className="absolute bottom-2 right-2 bg-black/80 px-2 py-0.5 text-sm">{video.duration}</span>}
                      </span>
                      <span className="mt-3 block font-['Oswald'] text-lg leading-snug">{video.title}</span>
                    </button>
                  ))}
                </div>
              </section>}

              {event.photos.length > 0 && <section>
                <h2 className={sectionTitle}>Photos</h2>
                <div className="mt-5 grid grid-flow-dense grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                  {event.photos.map((photo, index) => (
                    <button key={photo.file} type="button" onClick={() => setSelected({ photos: event.photos, index })} aria-label={`View photo: ${photo.alt}`} className={`group relative h-full w-full overflow-hidden bg-zinc-900 ${photo.wide ? "col-span-2 aspect-[8/5]" : "aspect-[4/5]"} ${focusRing}`}>
                      <img src={photoUrl(photo.file, "thumb")} alt={photo.alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </button>
                  ))}
                </div>
              </section>}
            </Tabs.Content>
          ))}
        </Tabs.Root>}
      </Tabs.Content>

      {/* Stays on the page while hidden, so switching tabs doesn't lock an event again. */}
      <Tabs.Content value={FIND} forceMount className="mx-auto min-h-[50vh] max-w-7xl px-5 pb-20 pt-8 outline-none data-[state=inactive]:hidden sm:px-6"><EventPhotos /></Tabs.Content>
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
  const video = "video" in selected ? selected.video : null;
  const { photos, index } = "photos" in selected ? selected : { photos: [], index: 0 };
  const photo = photos[index];
  const title = video ? video.title : photo.alt;
  const step = (direction: -1 | 1) => {
    if (photo) onChange({ photos, index: (index + direction + photos.length) % photos.length });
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
    {!video ? <>
      <button type="button" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); step(-1); }} className={`${roundButton} left-3 top-1/2 sm:left-6`}><ChevronLeft className="h-6 w-6" /></button>
      <img src={photoUrl(photo.file, "full")} alt={photo.alt} onClick={(event) => event.stopPropagation()} className="max-h-[85vh] max-w-full object-contain" />
      <button type="button" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); step(1); }} className={`${roundButton} right-3 top-1/2 sm:right-6`}><ChevronRight className="h-6 w-6" /></button>
    </> : video.source === "youtube" ? <iframe src={videoSrc(video)} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full max-w-[min(64rem,142vh)] border-0 bg-black" />
      : <video controls autoPlay playsInline preload="metadata" poster={videoStill(video)} onClick={(event) => event.stopPropagation()} className="max-h-[80vh] w-full max-w-5xl bg-black"><source src={videoSrc(video)} type="video/mp4" />Your browser does not support video playback.</video>}
    <p className="absolute inset-x-4 bottom-3 text-center text-sm text-white/80 sm:bottom-5">{video ? title : `${index + 1} of ${photos.length}`}</p>
  </div>;
}
