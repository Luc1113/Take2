export const DAY_START = 8 * 60; // 8:00 AM
export const DAY_END = 22 * 60; // 10:00 PM
export const TIME_STEP = 15; // minutes
export const HOUR_HEIGHT = 72; // px per hour: tall enough for a 15-minute break to hold a line of text
export const GRID_HEIGHT = ((DAY_END - DAY_START) / 60) * HOUR_HEIGHT;

const BLOCK_GAP = 2; // px left empty under a block so back-to-back blocks never touch

/** Position of a block on the week grid. Always true to its length, so it can't cover what follows. */
export function blockBox(start: number, duration: number) {
  return {
    top: ((start - DAY_START) / 60) * HOUR_HEIGHT,
    height: (duration / 60) * HOUR_HEIGHT - BLOCK_GAP,
  };
}

/** Every hour on the grid, for the gutter labels and the lines. */
export const HOUR_MARKS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, index) => DAY_START + index * 60);
export const markTop = (mark: number) => ((mark - DAY_START) / (DAY_END - DAY_START)) * GRID_HEIGHT;
export const formatHour = (minutes: number) => formatTime(minutes).replace(":00", "");

export function formatTime(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${String(minutes % 60).padStart(2, "0")} ${hour24 >= 12 ? "PM" : "AM"}`;
}
