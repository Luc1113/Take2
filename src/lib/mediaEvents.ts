import type { MediaEvent, Photo, Video } from "./media";

const files = import.meta.glob("../assets/media/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const photoUrl = (file: string, size: "thumb" | "full") => files[`../assets/media/${file}-${size}.webp`];
export const hasPhoto = (file: string) => Boolean(photoUrl(file, "thumb") && photoUrl(file, "full"));

const photosFrom = (prefix: string) => (number: number, alt: string, wide = false): Photo => ({ file: `${prefix}-${number}`, alt, wide });
const site = (slug: string, title: string, duration: string): Video => ({ source: "site", ref: slug, title, duration, still: slug });
const youtube = (still: string, ref: string, title: string, duration: string): Video => ({ source: "youtube", ref, title, duration, still });

const august = photosFrom("sns-2026");
const october = photosFrom("workshop-2026-10-25");
const platinum = photosFrom("platinum-2026-11-15");

// The photos and videos that ship with the site, and how they are arranged until someone saves changes in the admin.
// The admin can only offer what is listed here plus YouTube links, so new files need a line below:
// photos go in src/assets/media as <name>-thumb.webp and <name>-full.webp, hosted videos in public/media as <name>.mp4 and <name>.webp.
export const MEDIA_EVENTS: MediaEvent[] = [
  {
    id: "workshop-8-30",
    name: "Workshop",
    date: "2026-08-30",
    videos: [
      site("aydin-trevor-choreography", "Hand of God by Jon Bellion", "0:44"),
      site("sophie-choreography", "Fabulous by Meek", "1:00"),
      site("workshop-recap", "Workshop 8/30/26", "0:59"),
      site("aydin-trevor-class", "Aydin Rin’s & Trevor Mazzei’s Hand of God Class Montage", "1:05"),
      site("sophie-class", "Sophie Savelli’s Fabulous Class Montage", "1:13"),
    ],
    photos: [
      august(34, "The workshop in motion", true),
      august(8, "Dancers in the studio"),
      august(19, "Finding the movement"),
      august(20, "Dancers moving in sync"),
      august(94, "The full company"),
      august(52, "Dancers crossing the floor"),
      august(54, "A moment in class"),
      august(59, "Dancers on the beat"),
      august(65, "A dancer's solo movement"),
      august(73, "A dancer at center stage"),
      august(80, "Strength in motion"),
      august(85, "Energy in the studio"),
      august(99, "Dancers learning together"),
      august(107, "Movement mirrored across the room", true),
      august(116, "A day with Take 2"),
    ],
  },
  {
    id: "workshop-10-25",
    name: "Workshop",
    date: "2026-10-25",
    videos: [
      youtube("what-goes-around", "YR0hcDxluVU", "What Goes Around Comes Around", "1:04"),
      youtube("please-be-mine", "0bB9DeiBSII", "Please Be Mine by Molly Burch", "1:04"),
      youtube("issues", "oXM93YTALwY", "Issues by Julia Michaels", "0:56"),
    ],
    photos: [
      october(126, "Class reaching up together in the studio mirror", true),
      october(22, "Dancer reaching overhead in front of the Take 2 backdrop"),
      october(65, "Two dancers stepping forward with arms raised"),
      october(69, "Dancer in white reaching toward the camera"),
      october(32, "Dancers working through a phrase"),
      october(93, "Class lunging forward with arms extended", true),
      october(6, "Dancer with one arm framing the head", true),
      october(61, "Dancer with a raised arm while the group watches"),
      october(90, "Dancer mid-kick beside the mirror"),
      october(8, "Dancers seated in a circle on the studio floor", true),
      october(106, "Workshop group in front of the Take 2 backdrop", true),
      october(111, "Workshop group striking a playful pose", true),
      october(78, "Workshop group smiling with a teacher", true),
      october(118, "Teachers seated on the floor talking with dancers"),
    ],
  },
  {
    id: "platinum-11-15",
    name: "Platinum Dance Studio",
    date: "2026-11-15",
    videos: [
      youtube("platinum-recap", "yPeNV7rPyJo", "Platinum Dance Studio", "2:02"),
      youtube("platinum-camera-work", "Kz3KBihcAec", "Commercial Camera Work at Platinum", "1:03"),
      youtube("great-divide", "-lAN9ADhXCY", "The Great Divide by Noah Kahan", "1:00"),
      youtube("ornament", "0ga6AqvwWSk", "Ornament by Kiah Victoria", "0:41"),
    ],
    photos: [
      platinum(225, "Teachers watching the class run choreography", true),
      platinum(87, "Dancers with hands raised in formation"),
      platinum(124, "Teacher and dancers practicing in the mirror"),
      platinum(162, "Dancer with arms crossed overhead"),
      platinum(18, "Two young dancers smiling mid-move"),
      platinum(132, "Dancers pointing across the room", true),
      platinum(147, "Dancer focused on a hand detail"),
      platinum(181, "Class crossing the floor in the pink studio"),
      platinum(9, "Teacher demonstrating to young dancers", true),
      platinum(191, "Dancers stepping across the floor"),
      platinum(67, "Young dancer holding a pose toward the camera"),
      platinum(2, "Class crouching low beside the mirror", true),
      platinum(72, "Dancer sinking low by the Take 2 backdrop"),
      platinum(74, "Teacher leading dancers at the mirror"),
      platinum(234, "Platinum dancers with the Take 2 teachers", true),
      platinum(217, "Teacher and dancers talking on the floor"),
    ],
  },
];

export const PHOTO_LIBRARY = MEDIA_EVENTS.flatMap((event) => event.photos);
export const VIDEO_LIBRARY = MEDIA_EVENTS.flatMap((event) => event.videos);
