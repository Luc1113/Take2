import assert from "node:assert/strict";
import { test } from "node:test";
import { arrangeMenu, toggleFavorite } from "./menu.ts";

const GROUPS = [
  { name: "Favorites", tabs: [{ id: "dashboard" }] },
  { name: "Media", tabs: [{ id: "media" }, { id: "dropbox" }] },
  { name: "Settings", tabs: [{ id: "general" }] },
];
const shape = (groups: { name: string; tabs: { id: string }[] }[]) => groups.map(({ name, tabs }) => `${name}: ${tabs.map(({ id }) => id).join(", ")}`);

test("with no favorites the menu stays as it is", () => {
  assert.deepEqual(shape(arrangeMenu(GROUPS, [])), ["Favorites: dashboard", "Media: media, dropbox", "Settings: general"]);
});

test("a favorite moves to the first group, after what is always there", () => {
  assert.deepEqual(shape(arrangeMenu(GROUPS, ["dropbox"])), ["Favorites: dashboard, dropbox", "Media: media", "Settings: general"]);
});

test("favorites keep the order they were added in", () => {
  assert.deepEqual(shape(arrangeMenu(GROUPS, ["general", "media"]))[0], "Favorites: dashboard, general, media");
});

test("a group with nothing left in it is dropped", () => {
  assert.deepEqual(shape(arrangeMenu(GROUPS, ["general"])), ["Favorites: dashboard, general", "Media: media, dropbox"]);
});

test("favorites that aren't in the menu, or are always there, are ignored", () => {
  assert.deepEqual(shape(arrangeMenu(GROUPS, ["users", "dashboard"])), shape(arrangeMenu(GROUPS, [])));
});

test("toggling adds to the end, and takes out what is already there", () => {
  assert.deepEqual(toggleFavorite(["media"], "dropbox"), ["media", "dropbox"]);
  assert.deepEqual(toggleFavorite(["media", "dropbox"], "media"), ["dropbox"]);
});
