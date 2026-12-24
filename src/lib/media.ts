// Shapes, checks and reordering for the Media page. No React or file lookups in here.
import type { Errors } from "./content.ts";

/** `file` names a picture in src/assets/media, without its -thumb or -full ending. */
export type Photo = { file: string; alt: string; wide: boolean };
/** `ref` is a YouTube id, or the name of an .mp4 in public/media. `still` names a .webp there. YouTube's own still is used without one. */
export type Video = { source: "youtube" | "site"; ref: string; title: string; duration: string; still: string };
export type MediaEvent = { id: string; name: string; date: string; videos: Video[]; photos: Photo[] }; // date: 2026-08-30, or empty
export type MediaKind = "videos" | "photos";
export type Spot = { event: string; index: number };

const YOUTUBE_ID = /^[\w-]{11}$/;

/** Accepts any kind of YouTube link, or just the id. */
export function youtubeId(raw: string): string | null {
  const text = raw.trim();
  if (YOUTUBE_ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? parts[0]
    : host !== "youtube.com" && host !== "youtube-nocookie.com" ? null
    : ["shorts", "embed", "live", "v"].includes(parts[0]) ? parts[1] : url.searchParams.get("v");
  return id && YOUTUBE_ID.test(id) ? id : null;
}

export const videoSrc = (video: Video) => video.source === "youtube"
  ? `https://www.youtube-nocookie.com/embed/${video.ref}?autoplay=1&playsinline=1&rel=0` : `/media/${video.ref}.mp4`;
export const videoStill = (video: Video) => (video.still ? `/media/${video.still}.webp` : `https://i.ytimg.com/vi/${video.ref}/hqdefault.jpg`);
export const isSameVideo = (a: Video, b: Video) => a.source === b.source && a.ref === b.ref;

/** 2026-08-30 becomes 8/30/26. */
export function shortEventDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return day ? `${month}/${day}/${String(year).slice(-2)}` : "";
}
export const eventTitle = (event: { name: string; date: string }) => [event.name, shortEventDate(event.date)].filter(Boolean).join(" ");

/** Visitors only see events that have something in them. */
export const visibleEvents = (events: MediaEvent[]) => events.filter((event) => event.videos.length || event.photos.length);

const squeeze = (text: string) => text.trim().replace(/\s+/g, " ");

export type EventInput = { name: string; date: string };
export function cleanEvent(input: EventInput): { value: EventInput; errors: Errors<EventInput> } {
  const value = { name: squeeze(input.name), date: input.date };
  const errors: Errors<EventInput> = {};
  if (!value.name) errors.name = "Enter a name, like Workshop.";
  else if (value.name.length > 60) errors.name = "Keep the name under 60 characters.";
  if (value.date && !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) errors.date = "Pick a date, or leave it empty.";
  return { value, errors };
}

export type VideoInput = { link: string; title: string };
/** `before` is the video being edited, and `others` are the rest of the videos in the event it will be in. */
export function cleanVideo(input: VideoInput, before: Video | null, others: Video[]): { value: Video; errors: Errors<VideoInput> } {
  const title = squeeze(input.title);
  const errors: Errors<VideoInput> = {};
  let value: Video;
  if (before?.source === "site") value = { ...before, title };
  else {
    const ref = youtubeId(input.link) ?? "";
    // The length and the picture belong to the old video, so a new link starts without them.
    value = before?.ref === ref ? { ...before, title } : { source: "youtube", ref, title, duration: "", still: "" };
    if (!ref) errors.link = input.link.trim() ? "That isn't a link to a YouTube video." : "Paste a YouTube link.";
  }
  if (!errors.link && others.some((video) => isSameVideo(video, value))) errors.link = "That video is already in this event.";
  if (!title) errors.title = "Enter a title.";
  else if (title.length > 120) errors.title = "Keep the title under 120 characters.";
  return { value, errors };
}

/** Moves something within an event or to another one. Leave `to.index` out to put it last. */
export function moveMedia(events: MediaEvent[], kind: MediaKind, from: Spot, to: { event: string; index?: number }): MediaEvent[] {
  const item = events.find((event) => event.id === from.event)?.[kind][from.index];
  if (!item || !events.some((event) => event.id === to.event)) return events;
  return events.map((event) => {
    if (event.id !== from.event && event.id !== to.event) return event;
    const list: (Video | Photo)[] = event.id === from.event ? event[kind].filter((_, index) => index !== from.index) : [...event[kind]];
    if (event.id === to.event) list.splice(to.index ?? list.length, 0, item);
    return { ...event, [kind]: list };
  });
}

/** What's on the site but not in any event, so it can be put back. */
export const unusedPhotos = (events: MediaEvent[], library: Photo[]) =>
  library.filter((photo) => !events.some((event) => event.photos.some((used) => used.file === photo.file)));
export const unusedVideos = (events: MediaEvent[], library: Video[]) =>
  library.filter((video) => !events.some((event) => event.videos.some((used) => isSameVideo(used, video))));

/** Drops anything the page couldn't show, such as a photo that is no longer on the site. */
export function readEvents(raw: unknown, hasPhoto: (file: string) => boolean): MediaEvent[] {
  if (!Array.isArray(raw)) return [];
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const list = (value: unknown) => (Array.isArray(value) ? value as Record<string, unknown>[] : []);
  return raw.filter((event) => text(event?.id)).map((event) => ({
    id: text(event.id), name: text(event.name), date: text(event.date),
    videos: list(event.videos).map((video): Video => ({
      source: video.source === "site" ? "site" : "youtube", ref: text(video.ref), title: text(video.title), duration: text(video.duration), still: text(video.still),
    })).filter((video) => (video.source === "site" ? /^[\w-]+$/ : YOUTUBE_ID).test(video.ref) && /^[\w-]*$/.test(video.still)),
    photos: list(event.photos).map((photo) => ({ file: text(photo.file), alt: text(photo.alt), wide: photo.wide === true })).filter((photo) => hasPhoto(photo.file)),
  }));
}
