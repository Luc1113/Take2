export const NEXT_EVENT = {
  name: "The Performers’ Lab",
  street: "385 Sunrise Hwy",
  city: "West Babylon, NY 11704",
  starts: "2026-12-27T13:45:00-05:00",
  ends: "2026-12-27T19:30:00-05:00",
  dateLabel: "Sunday, December 27, 2026",
  timeLabel: "1:45pm - 7:30pm",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=385+Sunrise+Hwy%2C+West+Babylon%2C+NY+11704",
};

export const isUpcoming = (now: Date) => now.getTime() < new Date(NEXT_EVENT.ends).getTime();
