# Phase 5 design

Approved by Luca on 2026-12-23.

## Intent

Take 2 wants visitors to join a mailing list and see where the company will be next, and wants the class
builder and media page to match how they actually work. The next event is Sunday 2026-12-27, so the event
section is the most urgent piece.

## Goals

1. **Signup form (homepage).** First name, last name, email, phone. Phone is optional. Saved to Firestore.
2. **Where Are We Next? (homepage).** The Performers' Lab, 385 Sunrise Hwy, West Babylon, NY 11704,
   12/27/2026, 1:45pm - 7:30pm. After it ends, the section shows "Next stop coming soon, join the list".
3. **`/admin`.** Google sign-in replaces the placeholder login. Sidebar layout after Luca's screenshot, in
   Take 2 black and red. One tab, "Mailing List": count, search, table, Remove, Download CSV.
4. **Calendar.** Taller rows and true-to-scale blocks, so breaks and short classes never cover what follows.
   Hovering a placed class shows its details.
5. **Media.** One tab per event, videos first and then photos: Workshop 8/30/26, Workshop 10/25/26,
   Platinum Dance Studio 11/15/26. These replace the featured-video header.

## Waiting on material (not in this round)

- Curriculum edits: need the highlighted version of the document.
- Seven videos: three from 10/25 and four from Platinum. Those tabs launch with photos only.

## Non-goals

Sending email from the site, roles beyond "admin", editing signups.

## Constraints

- The site is static on GitHub Pages. Pushing to `main` deploys it. Nothing is pushed without Luca's OK.
- Only approved Google accounts can read or remove signups. The database rules enforce this, not just the page.
- Everyone else can only create a signup, and only with the expected fields.
- Photo dates follow Luca's list. The zip folders "8-25-26" and "10-15-26" are the 8/30 and 10/25 events.

## Approaches

- **Firebase login and database (picked by Luca).** No server to run. Take 2 sees and downloads the list itself.
- Email service such as Mailchimp: also sends the emails, but needs another account and is not on the site.
- Google Sheet: simplest, but no admin page and everything is manual.

## Calls made by the builder

- Phone is optional.
- The CSV holds every signup to date with duplicate emails collapsed to the newest. It opens in Excel and Sheets.
- Remove exists so people who ask to come off the list can be taken off.
- The second "Workshop 8/30/26" in the client's list is read as the title of the recap video.
- Media tabs keep the client's order.

## Open

- Take 2's admin Google accounts. Luca's account is the first admin; others can be added later.
