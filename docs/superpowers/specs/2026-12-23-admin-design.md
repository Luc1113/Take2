# Admin design

Requested by Luca on 2026-12-23, after Phase 5.

## Intent

Take 2 should run the site without a developer: change who is on staff, what courses are offered, and what the pages
say, and see who has been in touch.

## Structure

- **Dashboard:** new schedules, mailing list size, recent visits, next event, latest activity.
- **Content:** Staff, Photos (coming soon), Copy, Courses.
- **Outreach:** Metrics, Mailing List, Submitted Schedules.
- **Settings:** General (next event and contact details), Users (owners only).

## Decisions

- Public pages read staff, courses, copy, contact details and the next event from the database. Copy and contact
  details have a built-in fallback, used until the database answers.
- Content tabs edit a draft. **Preview** opens the real page with the draft in it, **Submit changes** publishes in one
  step, and leaving with edits shows "You have unsaved changes" with Resume and Cancel changes.
- "Send for consultation" saves the plan and contact details to Submitted Schedules instead of opening an email. Course
  names are stored with the plan, so later catalog changes don't rewrite old requests.
- Owners can do everything. Editors can do everything except manage users. Nobody can change their own role or status or
  remove themselves, so there is always an owner. `firestore.rules` enforces all of this.
- Metrics are daily totals the site adds up itself. Nothing about a visitor is stored, and the team's own browsers are
  not counted.
- Headshots are shrunk in the browser and kept in the database, which avoids needing file storage.

## Waiting on Luca

- **Photos and videos in the admin** need file storage, which needs a billing account on the Firebase project.
- **Email alerts for new schedules** need something that can send email. Until then, new ones show on the Dashboard and
  as a count in the sidebar.

## Testing against a local database

Run the Firebase emulators for auth on port 9199 and Firestore on port 8181, then `VITE_EMULATOR=true npm run dev`.
