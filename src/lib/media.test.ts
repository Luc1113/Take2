import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanEvent, cleanVideo, eventTitle, moveMedia, readEvents, unusedPhotos, unusedVideos, videoSrc, videoStill, visibleEvents, youtubeId,
  type MediaEvent, type Photo, type Video,
} from "./media.ts";

const photo = (file: string): Photo => ({ file, alt: file, wide: false });
const tube = (ref: string, over: Partial<Video> = {}): Video => ({ source: "youtube", ref, title: ref, duration: "", still: "", ...over });
const event = (id: string, over: Partial<MediaEvent> = {}): MediaEvent => ({ id, name: id, date: "", videos: [], photos: [], ...over });
const ID = "YR0hcDxluVU";
const files = (events: MediaEvent[]) => events.map((item) => item.photos.map((entry) => entry.file).join(""));

test("every kind of YouTube link gives the id", () => {
  for (const link of [ID, ` ${ID} `, `https://www.youtube.com/watch?v=${ID}`, `https://m.youtube.com/watch?app=desktop&v=${ID}&t=5s`, `youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/embed/${ID}`, `https://youtube.com/live/${ID}?feature=share`]) assert.equal(youtubeId(link), ID, link);
  for (const link of ["", "hello", "https://vimeo.com/123", "https://www.youtube.com/@Take2Company", "https://youtu.be/short", `https://evil.com/watch?v=${ID}`, `https://youtube.com.evil.com/watch?v=${ID}`]) assert.equal(youtubeId(link), null, link);
});

test("videos play from the right place", () => {
  assert.match(videoSrc(tube(ID)), /^https:\/\/www\.youtube-nocookie\.com\/embed\/YR0hcDxluVU\?/);
  assert.equal(videoStill(tube(ID)), `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  assert.equal(videoStill(tube(ID, { still: "issues" })), "/media/issues.webp");
  assert.equal(videoSrc({ ...tube("sophie-class"), source: "site" }), "/media/sophie-class.mp4");
});

test("events are named with their date, and empty ones stay hidden", () => {
  assert.equal(eventTitle({ name: "Workshop", date: "2026-08-30" }), "Workshop 8/30/26");
  assert.equal(eventTitle({ name: "Workshop", date: "" }), "Workshop");
  assert.deepEqual(visibleEvents([event("a"), event("b", { photos: [photo("1")] })]).map((item) => item.id), ["b"]);
  assert.ok(cleanEvent({ name: "  ", date: "" }).errors.name);
  assert.deepEqual(cleanEvent({ name: " Spring  Tour ", date: "" }), { value: { name: "Spring Tour", date: "" }, errors: {} });
});

test("a new link drops the old video's length and picture, and a new title keeps them", () => {
  const before = tube(ID, { duration: "1:04", still: "issues" });
  assert.deepEqual(cleanVideo({ link: `https://youtu.be/${ID}`, title: " New  name " }, before, []), { value: { ...before, title: "New name" }, errors: {} });
  assert.deepEqual(cleanVideo({ link: "https://youtu.be/0bB9DeiBSII", title: "x" }, before, []).value, tube("0bB9DeiBSII", { title: "x" }));
  assert.ok(cleanVideo({ link: ID, title: "x" }, null, [before]).errors.link);
  assert.ok(cleanVideo({ link: "nope", title: "" }, null, []).errors.link);
  const hosted: Video = { ...tube("sophie-class"), source: "site" };
  assert.deepEqual(cleanVideo({ link: "", title: "Renamed" }, hosted, []), { value: { ...hosted, title: "Renamed" }, errors: {} });
});

test("moving works within an event, between events, and never loses anything", () => {
  const events = [event("a", { photos: ["1", "2", "3"].map(photo) }), event("b", { photos: ["4"].map(photo) })];
  const move = (from: number, to: { event: string; index?: number }) => files(moveMedia(events, "photos", { event: "a", index: from }, to));
  assert.deepEqual(move(0, { event: "a", index: 2 }), ["231", "4"]);
  assert.deepEqual(move(2, { event: "a", index: 0 }), ["312", "4"]);
  assert.deepEqual(move(1, { event: "a", index: 1 }), ["123", "4"]);
  assert.deepEqual(move(1, { event: "b", index: 0 }), ["13", "24"]);
  assert.deepEqual(move(1, { event: "b" }), ["13", "42"]);
  assert.deepEqual(move(1, { event: "gone" }), ["123", "4"]);
  assert.deepEqual(move(9, { event: "b" }), ["123", "4"]);
  assert.deepEqual(files(events), ["123", "4"]);
});

test("removed things can be found again", () => {
  const events = [event("a", { photos: [photo("1")], videos: [tube(ID)] })];
  assert.deepEqual(unusedPhotos(events, ["1", "2"].map(photo)).map((item) => item.file), ["2"]);
  assert.deepEqual(unusedVideos(events, [tube(ID), tube("0bB9DeiBSII")]).map((item) => item.ref), ["0bB9DeiBSII"]);
});

test("saved events come back the same, minus anything that can't be shown", () => {
  const good = event("a", { name: "Workshop", date: "2026-08-30", videos: [tube(ID)], photos: [photo("1")] });
  assert.deepEqual(readEvents([good], () => true), [good]);
  assert.deepEqual(readEvents([{ ...good, videos: [tube("../../x"), { ...tube("a/b"), source: "site" }, tube(ID, { still: "../x" })], photos: [photo("gone")] }], () => false), [{ ...good, videos: [], photos: [] }]);
  assert.deepEqual(readEvents("junk", () => true), []);
  assert.deepEqual(readEvents([null, {}, { id: "x" }], () => true), [event("x", { name: "" })]);
});
