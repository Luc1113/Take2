import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ImagePlus, Pencil, Play, Plus, Trash2, Upload } from "lucide-react";
import homeMontage from "../../assets/home-montage.mp4";
import homeMontagePoster from "../../assets/home-montage-poster.webp";
import { publishSite } from "../../lib/adminApi";
import type { Errors } from "../../lib/content";
import {
  cleanEvent, cleanVideo, eventTitle, moveMedia, unusedPhotos, unusedVideos, videoStill, youtubeId,
  type EventInput, type MediaEvent, type MediaKind, type Photo, type Spot, type Video, type VideoInput,
} from "../../lib/media";
import { PHOTO_LIBRARY, photoUrl, VIDEO_LIBRARY } from "../../lib/mediaEvents";
import { readMedia } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { EditorModal, Empty, Field, iconButton, inputStyle, primaryButton, quietButton } from "./ui";

const publish = (_: MediaEvent[], events: MediaEvent[]) => publishSite("media", { events });

type Task =
  | { type: "event"; event?: MediaEvent }
  | { type: "video"; event: MediaEvent; index?: number }
  | { type: "photo"; event: MediaEvent; index: number }
  | { type: "library"; kind: MediaKind; event: MediaEvent };

export function MediaTab() {
  const draft = useDraft(readMedia, publish);
  const [task, setTask] = useState<Task | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const events = draft.value ?? [];
  const spare = { photos: unusedPhotos(events, PHOTO_LIBRARY), videos: unusedVideos(events, VIDEO_LIBRARY) };

  const setEvent = (id: string, change: Partial<MediaEvent>) => draft.change(events.map((event) => (event.id === id ? { ...event, ...change } : event)));
  const move = (kind: MediaKind, from: Spot, to: { event: string; index?: number }) => {
    draft.change(moveMedia(events, kind, from, to));
    setAnnouncement(to.index === undefined ? "Moved to the end of the event." : `Moved to place ${to.index + 1}.`);
  };
  const moveEvent = (index: number, by: -1 | 1) => {
    const next = [...events];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    draft.change(next);
  };
  const remove = (event: MediaEvent, kind: MediaKind, index: number) => setEvent(event.id, { [kind]: (event[kind] as unknown[]).filter((_, at) => at !== index) });

  const handleEvent = (input: EventInput) => {
    if (task?.type !== "event") return;
    if (task.event) setEvent(task.event.id, input);
    else draft.change([...events, { ...input, id: crypto.randomUUID(), videos: [], photos: [] }]);
    setTask(null);
  };
  /** Saves an edited video or photo, and moves it if another event was picked. */
  const handleItem = (kind: MediaKind, item: Video | Photo, eventId: string) => {
    if (task?.type !== "video" && task?.type !== "photo") return;
    const { event, index } = task;
    if (index === undefined) draft.change(events.map((entry) => (entry.id === eventId ? { ...entry, [kind]: [...entry[kind], item] } : entry)));
    else {
      const edited = events.map((entry) => (entry.id === event.id ? { ...entry, [kind]: (entry[kind] as (Video | Photo)[]).map((old, at) => (at === index ? item : old)) } : entry));
      draft.change(eventId === event.id ? edited : moveMedia(edited, kind, { event: event.id, index }, { event: eventId }));
    }
    setTask(null);
  };

  return (
    <DraftPage title="Photos & Videos" note="The events on the Media page, and what's in them." draft={draft} pages={[{ label: "Media", path: "/media/" }]} toPreview={(media) => ({ media })}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border border-dashed border-white/25 px-4 py-3.5">
        <UploadSoon label="Upload photos or videos" />
        <p className="min-w-0 flex-1 basis-72 text-white/75">You can&apos;t upload new files yet. For now, add videos with a YouTube link and arrange the photos that are already on the site.</p>
      </div>
      <p role="status" className="sr-only">{announcement}</p>

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-medium">Homepage video</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 border border-white/15 p-3">
          <video controls muted playsInline preload="none" poster={homeMontagePoster} src={homeMontage} aria-label="Homepage video" className="aspect-video w-full bg-black sm:w-72" />
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-medium">Banner montage</p>
            <p className="mb-3 text-white/70">Plays without sound behind the headline on the homepage.</p>
            <UploadSoon label="Replace video" />
          </div>
        </div>
      </section>

      <div className="mb-1 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">Events</h2>
        <button type="button" onClick={() => setTask({ type: "event" })} className={primaryButton}><Plus className="h-4 w-4" />Add event</button>
      </div>
      <p className="mb-4 text-white/70">Each one is a tab on the Media page, in this order.</p>
      {!events.length && <Empty>No events yet. Add one to start filling the Media page.</Empty>}

      <div className="space-y-8">
        {events.map((event, index) => {
          const name = eventTitle(event);
          return (
            <section key={event.id} aria-label={name} className="border border-white/15">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/15 bg-white/[0.04] py-2 pl-4 pr-2">
                <h3 className="min-w-0 flex-1 basis-52 break-words text-lg font-medium">{name}</h3>
                <div className="ml-auto flex">
                  <button type="button" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => moveEvent(index, -1)} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Move ${name} down`} disabled={index === events.length - 1} onClick={() => moveEvent(index, 1)} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Rename ${name}`} onClick={() => setTask({ type: "event", event })} className={iconButton}><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Remove ${name}`} onClick={() => draft.change(events.filter((entry) => entry !== event))} className={iconButton}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="space-y-7 p-4">
                {!event.videos.length && !event.photos.length && <p className="text-white/75">Nothing here yet. Visitors won&apos;t see this event until it has a video or a photo.</p>}
                <div>
                  <h4 className="mb-3 font-medium">Videos <span className="font-normal text-white/60">({event.videos.length})</span></h4>
                  <ul className="mb-3 divide-y divide-white/10 border border-white/15 empty:hidden">
                    {event.videos.map((video, at) => (
                      <li key={`${video.source}-${video.ref}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-2.5 sm:flex-nowrap">
                        <img src={videoStill(video)} alt="" loading="lazy" className="aspect-video w-28 shrink-0 bg-zinc-900 object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="break-words font-medium">{video.title}</p>
                          <p className="text-white/70">{video.source === "youtube" ? "YouTube" : "On this site"}{video.duration && ` · ${video.duration}`}</p>
                        </div>
                        <div className="flex w-full justify-end sm:w-auto">
                          <button type="button" aria-label={`Move ${video.title} up`} disabled={at === 0} onClick={() => move("videos", { event: event.id, index: at }, { event: event.id, index: at - 1 })} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
                          <button type="button" aria-label={`Move ${video.title} down`} disabled={at === event.videos.length - 1} onClick={() => move("videos", { event: event.id, index: at }, { event: event.id, index: at + 1 })} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
                          <button type="button" aria-label={`Edit ${video.title}`} onClick={() => setTask({ type: "video", event, index: at })} className={iconButton}><Pencil className="h-4 w-4" /></button>
                          <button type="button" aria-label={`Remove ${video.title}`} onClick={() => remove(event, "videos", at)} className={iconButton}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" onClick={() => setTask({ type: "video", event })} className={quietButton}><Play className="h-4 w-4" />Add YouTube video</button>
                    {spare.videos.length > 0 && <button type="button" onClick={() => setTask({ type: "library", kind: "videos", event })} className={quietButton}><Plus className="h-4 w-4" />Add removed video ({spare.videos.length})</button>}
                  </div>
                </div>
                <div>
                  <h4 className="font-medium">Photos <span className="font-normal text-white/60">({event.photos.length})</span></h4>
                  {event.photos.length > 1 && <p className="text-white/70">Drag to reorder, or use the arrows.</p>}
                  <PhotoGrid event={event} onMove={(from, to) => move("photos", from, to)} onEdit={(at) => setTask({ type: "photo", event, index: at })} onRemove={(at) => remove(event, "photos", at)} />
                  <button type="button" disabled={!spare.photos.length} onClick={() => setTask({ type: "library", kind: "photos", event })} className={quietButton}><ImagePlus className="h-4 w-4" />Add photos from the site</button>
                  {!spare.photos.length && <p className="mt-2 text-sm text-white/65">Every photo on the site is in an event. Remove one, or edit it to move it here.</p>}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {task?.type === "event" && <EventEditor event={task.event} onDone={handleEvent} onClose={() => setTask(null)} />}
      {task?.type === "video" && <VideoEditor video={task.index === undefined ? null : task.event.videos[task.index]} startIn={task.event.id} events={events} onDone={(video, eventId) => handleItem("videos", video, eventId)} onClose={() => setTask(null)} />}
      {task?.type === "photo" && <PhotoEditor photo={task.event.photos[task.index]} startIn={task.event.id} events={events} onDone={(photo, eventId) => handleItem("photos", photo, eventId)} onClose={() => setTask(null)} />}
      {task?.type === "library" && (task.kind === "photos"
        ? <Library title={`Add photos to ${eventTitle(task.event)}`} items={spare.photos} toCard={(photo) => ({ label: photo.alt, still: photoUrl(photo.file, "thumb"), shape: "aspect-[4/5]" })}
            onDone={(photos) => { setEvent(task.event.id, { photos: [...task.event.photos, ...photos] }); setTask(null); }} onClose={() => setTask(null)} />
        : <Library title={`Add videos to ${eventTitle(task.event)}`} items={spare.videos} toCard={(video) => ({ label: video.title, still: videoStill(video), shape: "aspect-video" })}
            onDone={(videos) => { setEvent(task.event.id, { videos: [...task.event.videos, ...videos] }); setTask(null); }} onClose={() => setTask(null)} />)}
    </DraftPage>
  );
}

function UploadSoon({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <button type="button" disabled className={quietButton}><Upload className="h-4 w-4" />{label}</button>
      <span className="bg-amber-400/15 px-2 py-0.5 text-sm font-medium text-amber-300">Coming soon</span>
    </span>
  );
}

const PHOTO_DRAG = "application/x-take2-photo";

function PhotoGrid({ event, onMove, onEdit, onRemove }: { event: MediaEvent; onMove: (from: Spot, to: Spot) => void; onEdit: (index: number) => void; onRemove: (index: number) => void }) {
  const [over, setOver] = useState<number | null>(null);
  const last = event.photos.length - 1;
  const here = (index: number): Spot => ({ event: event.id, index });
  return (
    <ul className="my-3 grid grid-cols-2 gap-3 empty:hidden sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {event.photos.map((photo, index) => (
        <li
          key={photo.file} draggable
          onDragStart={(drag) => { drag.dataTransfer.setData(PHOTO_DRAG, JSON.stringify(here(index))); drag.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(drag) => { if (drag.dataTransfer.types.includes(PHOTO_DRAG)) { drag.preventDefault(); setOver(index); } }}
          onDragLeave={() => setOver(null)}
          onDrop={(drag) => { drag.preventDefault(); setOver(null); const from = drag.dataTransfer.getData(PHOTO_DRAG); if (from) onMove(JSON.parse(from) as Spot, here(index)); }}
          className={`cursor-grab border bg-[#0a0a0a] active:cursor-grabbing ${over === index ? "border-red-500 outline-2 outline-red-500" : "border-white/15"}`}
        >
          <div className="relative">
            <img src={photoUrl(photo.file, "thumb")} alt={photo.alt} title={photo.alt} loading="lazy" draggable={false} className="aspect-[4/5] w-full object-cover" />
            {photo.wide && <span className="absolute left-2 top-2 bg-black/80 px-1.5 py-0.5 text-xs">Wide</span>}
          </div>
          <div className="flex justify-between">
            <button type="button" aria-label={`Move earlier: ${photo.alt}`} disabled={index === 0} onClick={() => onMove(here(index), here(index - 1))} className={photoButton}><ArrowLeft className="h-4 w-4" /></button>
            <button type="button" aria-label={`Move later: ${photo.alt}`} disabled={index === last} onClick={() => onMove(here(index), here(index + 1))} className={photoButton}><ArrowRight className="h-4 w-4" /></button>
            <button type="button" aria-label={`Edit: ${photo.alt}`} onClick={() => onEdit(index)} className={photoButton}><Pencil className="h-4 w-4" /></button>
            <button type="button" aria-label={`Remove: ${photo.alt}`} onClick={() => onRemove(index)} className={photoButton}><Trash2 className="h-4 w-4" /></button>
          </div>
        </li>
      ))}
    </ul>
  );
}
const photoButton = `${iconButton} w-auto! min-w-0 flex-1`;

function EventEditor({ event, onDone, onClose }: { event?: MediaEvent; onDone: (input: EventInput) => void; onClose: () => void }) {
  const [start] = useState<EventInput>(() => ({ name: event?.name ?? "", date: event?.date ?? "" }));
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<Errors<EventInput>>({});
  const handleSubmit = () => {
    const { value, errors: found } = cleanEvent(form);
    setErrors(found);
    if (!Object.keys(found).length) onDone(value);
  };
  return (
    <EditorModal title={event ? "Edit event" : "Add event"} submitLabel="Done" dirty={form.name !== start.name || form.date !== start.date} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Name" error={errors.name} hint="A studio's name, or something like Workshop.">{(props) => <input {...props} value={form.name} onChange={(change) => setForm({ ...form, name: change.target.value })} className={inputStyle} />}</Field>
      <Field label="Date (optional)" error={errors.date}>{(props) => <input {...props} type="date" value={form.date} onChange={(change) => setForm({ ...form, date: change.target.value })} className={inputStyle} />}</Field>
    </EditorModal>
  );
}

function EventSelect({ value, events, onChange }: { value: string; events: MediaEvent[]; onChange: (id: string) => void }) {
  return (
    <Field label="Event">{(props) => (
      <select {...props} value={value} onChange={(event) => onChange(event.target.value)} className={inputStyle}>
        {events.map((event) => <option key={event.id} value={event.id}>{eventTitle(event)}</option>)}
      </select>
    )}</Field>
  );
}

/** The video's title on YouTube, without the company name at the end. */
async function lookUpTitle(id: string): Promise<string> {
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  const { title } = (await response.json()) as { title: string };
  return title.replace(/\s*\|\s*Take ?2( the Company)?\s*$/i, "");
}

function VideoEditor({ video, startIn, events, onDone, onClose }: { video: Video | null; startIn: string; events: MediaEvent[]; onDone: (video: Video, eventId: string) => void; onClose: () => void }) {
  const [start] = useState<VideoInput>(() => ({ link: video ? `https://youtu.be/${video.ref}` : "", title: video?.title ?? "" }));
  const [form, setForm] = useState(start);
  const [eventId, setEventId] = useState(startIn);
  const [errors, setErrors] = useState<Errors<VideoInput>>({});
  const [lookup, setLookup] = useState<"idle" | "looking" | "missing">("idle");
  const filled = useRef(start.title); // The last title this form filled in, so typed ones are never replaced.
  const isHosted = video?.source === "site";
  const id = isHosted ? null : youtubeId(form.link);

  useEffect(() => {
    if (!id || id === video?.ref) { setLookup("idle"); return; }
    let live = true;
    setLookup("looking");
    lookUpTitle(id).then((title) => {
      if (!live) return;
      setLookup("idle");
      setForm((current) => {
        if (current.title.trim() && current.title !== filled.current) return current;
        filled.current = title;
        return { ...current, title };
      });
    }, () => live && setLookup("missing"));
    return () => { live = false; };
  }, [id, video?.ref]);

  const handleSubmit = () => {
    const others = (events.find((event) => event.id === eventId)?.videos ?? []).filter((item) => item !== video);
    const { value, errors: found } = cleanVideo(form, video, others);
    setErrors(found);
    if (!Object.keys(found).length) onDone(value, eventId);
  };
  let hint: ReactNode = "Copy it from the address bar or the Share button. The video has to be public or unlisted.";
  if (lookup === "looking") hint = "Finding the video...";
  if (lookup === "missing") hint = <span className="text-amber-300">YouTube couldn&apos;t find that video. Check that it&apos;s public or unlisted and allows embedding.</span>;

  return (
    <EditorModal title={video ? "Edit video" : "Add YouTube video"} submitLabel="Done" dirty={form.link !== start.link || form.title !== start.title || eventId !== startIn} onSubmit={handleSubmit} onClose={onClose}>
      {!isHosted && <Field label="YouTube link" error={errors.link} hint={hint}>{(props) => <input {...props} type="url" inputMode="url" placeholder="https://youtu.be/..." value={form.link} onChange={(event) => { setForm({ ...form, link: event.target.value }); setErrors({ ...errors, link: undefined }); }} className={inputStyle} />}</Field>}
      {(id || isHosted) && lookup !== "missing" && <img src={isHosted || (video && id === video.ref) ? videoStill(video!) : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" className="aspect-video w-full max-w-xs bg-zinc-900 object-cover" />}
      <Field label="Title" error={isHosted ? errors.title ?? errors.link : errors.title}>{(props) => <input {...props} value={form.title} onChange={(event) => { setForm({ ...form, title: event.target.value }); setErrors({ ...errors, title: undefined }); }} className={inputStyle} />}</Field>
      <EventSelect value={eventId} events={events} onChange={setEventId} />
    </EditorModal>
  );
}

function PhotoEditor({ photo, startIn, events, onDone, onClose }: { photo: Photo; startIn: string; events: MediaEvent[]; onDone: (photo: Photo, eventId: string) => void; onClose: () => void }) {
  const [alt, setAlt] = useState(photo.alt);
  const [wide, setWide] = useState(photo.wide);
  const [eventId, setEventId] = useState(startIn);
  const [error, setError] = useState<string>();
  const handleSubmit = () => {
    const value = alt.trim().replace(/\s+/g, " ");
    if (!value || value.length > 200) return setError(value ? "Keep it under 200 characters." : "Say what's in the photo.");
    onDone({ ...photo, alt: value, wide }, eventId);
  };
  return (
    <EditorModal title="Edit photo" submitLabel="Done" dirty={alt !== photo.alt || wide !== photo.wide || eventId !== startIn} onSubmit={handleSubmit} onClose={onClose}>
      <img src={photoUrl(photo.file, "full")} alt="" className="max-h-64 max-w-full object-contain" />
      <Field label="Description" error={error} hint="Read out to people who can't see the photo, and used by Google.">{(props) => <input {...props} value={alt} onChange={(event) => { setAlt(event.target.value); setError(undefined); }} className={inputStyle} />}</Field>
      <EventSelect value={eventId} events={events} onChange={setEventId} />
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={wide} onChange={(event) => setWide(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-red-600" />
        <span>Show it wide<span className="block font-normal text-white/65">Takes up two spaces on the Media page. Best for photos taken sideways.</span></span>
      </label>
    </EditorModal>
  );
}

function Library<T>({ title, items, toCard, onDone, onClose }: { title: string; items: T[]; toCard: (item: T) => { label: string; still: string; shape: string }; onDone: (items: T[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<T[]>([]);
  return (
    <EditorModal title={title} submitLabel={picked.length ? `Add ${picked.length}` : "Add"} dirty={picked.length > 0} onSubmit={() => (picked.length ? onDone(picked) : onClose())} onClose={onClose}>
      <p className="text-white/75">These are on the site but not in any event. They&apos;re added in the order you pick them.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item) => {
          const { label, still, shape } = toCard(item);
          const place = picked.indexOf(item);
          return (
            <label key={still} className="relative cursor-pointer">
              <input type="checkbox" checked={place >= 0} onChange={() => setPicked(place >= 0 ? picked.filter((entry) => entry !== item) : [...picked, item])} className="peer sr-only" />
              <img src={still} alt="" className={`w-full bg-zinc-900 object-cover outline-offset-2 peer-checked:outline-3 peer-checked:outline-red-500 peer-focus-visible:outline-2 peer-focus-visible:outline-white ${shape}`} />
              {place >= 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-red-600 text-sm font-medium">{place + 1}</span>}
              <span className="mt-1.5 block text-sm leading-5 text-white/80">{label}</span>
            </label>
          );
        })}
      </div>
    </EditorModal>
  );
}
