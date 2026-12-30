# Admin design

Requested by Luca on 2026-12-23, after Phase 5.

## Intent

Take 2 should run the site without a developer: change who is on staff, what courses are offered, and what the pages
say, and see who has been in touch.

## Structure

- **Favorites:** Dashboard (new schedules, mailing list size, recent visits, next event, latest activity), then whichever
  tabs the person picked.
- **Outreach:** Submitted Schedules, Mailing List, Email (see `2026-12-30-email-design.md`), Metrics.
- **Media:** Photos & Videos (uploads coming soon), Dropbox.
- **Website:** Announcements (Where Are We Next? and Alerts, the red bar across the top of the site), Staff, Courses, Copy.
- **Settings:** General (form switches, contact details, and a danger zone for owners), Users
  (owners only), Edit Favorites.

## Decisions

- Public pages read staff, courses, copy, contact details and the next event from the database. Copy and contact
  details have a built-in fallback, used until the database answers.
- Content tabs edit a draft. **Preview** opens the real page with the draft in it, **Submit changes** publishes in one
  step, and leaving with edits shows "You have unsaved changes" with Resume and Cancel changes.
- "Send for consultation" saves the plan and contact details to Submitted Schedules instead of opening an email. Course
  names are stored with the plan, so later catalog changes don't rewrite old requests.
- Owners can do everything. Editors can do everything except manage users. Nobody can change their own role or status or
  remove themselves, so there is always an owner. `firestore.rules` enforces all of this.
- Users shows when each person last signed in, which is noted every time they open the admin.
- Metrics are daily totals the site adds up itself. Nothing about a visitor is stored, and the team's own browsers are
  not counted.
- Staff are founders, team or assistants. The two founders can be edited but not added or removed. Assistants show as small
  portrait cards below the team, with a description of up to 160 characters and no title.
- Headshots are shrunk in the browser and kept in the database, which avoids needing file storage.
- Photos & Videos saves the arrangement of the Media page to `site/media`: events, their order, YouTube videos, and which of
  the photos already on the site go where. Until it is first saved, the page uses `src/lib/mediaEvents.ts`. Photos taken out
  of every event can be added back. Events with nothing in them are hidden from visitors.
- The Media page has two tabs: Featured, and Find Your Media (`/media/#find-your-media`), where parents search the Dropbox folders.
- Dropbox lists full photo folders that parents search for. `dropbox` holds what everyone can see.
  An event with a code shows its name and date there, and its link is stored apart in `dropboxLinks`, named `<event id>_<code>`.
  Visitors can fetch one of those by its exact name but can't list them, so the link is only sent to someone with the code.
  Firestore can't slow down guessing, so codes are at least 6 characters and the admin suggests random ones.
- Build Your Experience can hold up to 4 rooms. Each day splits into a column per room, and a room can't be booked twice at once.
  Plans store the room's name with each class and break, and leave it empty when there's only one room.
- People on the mailing list can be edited, and admins can add someone. Only an email is needed. Someone who unsubscribed can't be added back by an admin. A missing name is saved and shown as "-", and left empty in the CSV.
- The next event and alerts have their own page but are saved in `site/general` with the other settings. Both pages save only the fields
  that changed, so an older page can't undo the other's edits.
- Favorites belong to each person and are saved on their entry in `admins`. A favorite moves out of its group, so each tab
  shows once. Dashboard is always the first one.
- When someone else has the admin open, a strip under the header says who and where, and pages with a Submit button warn if
  you're both on the same one. Each browser notes the time in `presence` once a minute and on every tab change. A page left
  in the background stops, unless it holds unsaved edits, and someone not heard from for two and a half minutes is gone.
  Once a minute keeps it well inside Firebase's free daily reads, which the public site shares.
- The strip also says when your own account is open more than once. Tabs in one browser count each other with a shared Web
  Lock, so it needs no database and clears as soon as one closes. Other browsers and devices are noticed through `presence`,
  where each check-in notes which browser wrote it.
- Submitted schedules open on the same week calendar they were built on, with a list as the other view. Phones start on the
  list.
- Danger zone actions happen straight away. Taking the site offline is saved apart from the other settings, so an open
  settings page can't undo it, and `firestore.rules` only lets owners change it. Deleting asks for a typed word.

## Waiting on Luca

- **Uploading photos and videos**, including a new homepage montage, needs file storage, which needs a billing account on the
  Firebase project. Luca decided on 2026-12-24 to leave uploads as "coming soon" for now.
- **Email alerts for new schedules** need something that can send email. Until then, new ones show on the Dashboard and
  as a count in the sidebar.

## Testing against a local database

Run the Firebase emulators for auth on port 9199 and Firestore on port 8181, then `VITE_EMULATOR=true npm run dev`.
