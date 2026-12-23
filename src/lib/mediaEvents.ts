export type Photo = { kind: "photo"; alt: string; thumb: string; full: string; wide: boolean };
export type Film = { kind: "video"; title: string; thumb: string; src: string; duration: string };
export type MediaEvent = { id: string; name: string; date: string; films: Film[]; photos: Photo[] };

const files = import.meta.glob("../assets/media/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

const photosFrom = (prefix: string) => (number: number, alt: string, wide = false): Photo => ({
  kind: "photo", alt, wide,
  thumb: files[`../assets/media/${prefix}-${number}-thumb.webp`],
  full: files[`../assets/media/${prefix}-${number}-full.webp`],
});
const film = (slug: string, title: string, duration: string): Film => ({
  kind: "video", title, duration, thumb: `/media/${slug}.webp`, src: `/media/${slug}.mp4`,
});

const august = photosFrom("sns-2026");
const october = photosFrom("workshop-2026-10-25");
const platinum = photosFrom("platinum-2026-11-15");

// To add a video: put <slug>.mp4 and a <slug>.webp still in public/media, then add a film() line to its event.
export const MEDIA_EVENTS: MediaEvent[] = [
  {
    id: "workshop-8-30",
    name: "Workshop",
    date: "8/30/26",
    films: [
      film("aydin-trevor-choreography", "Hand of God by Jon Bellion", "0:44"),
      film("sophie-choreography", "Fabulous by Meek", "1:00"),
      film("workshop-recap", "Workshop 8/30/26", "0:59"),
      film("aydin-trevor-class", "Aydin Rin’s & Trevor Mazzei’s Hand of God Class Montage", "1:05"),
      film("sophie-class", "Sophie Savelli’s Fabulous Class Montage", "1:13"),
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
    date: "10/25/26",
    films: [],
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
    date: "11/15/26",
    films: [],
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
