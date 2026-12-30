// Checks the live database rules as a signed-out visitor:
//   node scripts/check-rules.mjs
// The one allowed write is a test signup. Remove it afterwards with the command it prints.
const project = "take2-company";
const root = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
const name = (path) => `projects/${project}/databases/(default)/documents/${path}`;
const run = Date.now();

const good = { firstName: "Rules", lastName: "Check", email: `rules-check-${run}@example.com`, phone: "(631) 555-0100" };
const toFields = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, { stringValue: value }]));

function create(path, data, { serverTime = true, extra = {} } = {}) {
  const write = { update: { name: name(path), fields: { ...toFields(data), ...extra } }, currentDocument: { exists: false } };
  if (serverTime) write.updateTransforms = [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }];
  return fetch(`${root}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ writes: [write] }),
  });
}

const without = (key) => Object.fromEntries(Object.entries(good).filter(([k]) => k !== key));
const id = `rules-check-${run}`;

const checks = [
  ["valid signup is accepted", 200, () => create(`signups/${id}`, good)],
  ["empty phone is accepted", 200, () => create(`signups/${id}-nophone`, { ...good, phone: "" })],
  ["extra field is refused", 403, () => create(`signups/${id}-a`, { ...good, role: "admin" })],
  ["missing last name is refused", 403, () => create(`signups/${id}-b`, without("lastName"))],
  ["bad email is refused", 403, () => create(`signups/${id}-c`, { ...good, email: "not-an-email" })],
  ["over-long name is refused", 403, () => create(`signups/${id}-d`, { ...good, firstName: "a".repeat(81) })],
  ["formula in phone is refused", 403, () => create(`signups/${id}-e`, { ...good, phone: "=HYPERLINK(1)" })],
  ["visitor-chosen date is refused", 403, () =>
    create(`signups/${id}-f`, good, { serverTime: false, extra: { createdAt: { timestampValue: "2020-01-01T00:00:00Z" } } })],
  ["listing signups is refused", 403, () => fetch(`${root}/signups`)],
  ["reading one signup is refused", 403, () => fetch(`${root}/signups/${id}`)],
  ["changing a signup is refused", 403, () => fetch(`${root}/signups/${id}?updateMask.fieldPaths=email`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: toFields({ email: "changed@example.com" }) }) })],
  ["deleting a signup is refused", 403, () => fetch(`${root}/signups/${id}`, { method: "DELETE" })],
  ["making yourself admin is refused", 403, () => create("admins/rules-check@example.com", { note: "x" }, { serverTime: false })],
  ["listing admins is refused", 403, () => fetch(`${root}/admins`)],
  ["seeing who is signed in is refused", 403, () => fetch(`${root}/presence`)],
  ["saying you're signed in is refused", 403, () => create("presence/rules-check@example.com", { name: "x", tab: "staff" }, { serverTime: false })],
  ["listing schedules is refused", 403, () => fetch(`${root}/schedules`)],
  ["changing staff is refused", 403, () => create("staff/rules-check", { name: "x" }, { serverTime: false })],
  ["staff can be read", 200, () => fetch(`${root}/staff`)],
  ["courses can be read", 200, () => fetch(`${root}/courses`)],
  ["Dropbox events can be read", 200, () => fetch(`${root}/dropbox`)],
  ["adding a Dropbox event is refused", 403, () => create("dropbox/rules-check", { name: "x" }, { serverTime: false })],
  ["listing locked Dropbox links is refused", 403, () => fetch(`${root}/dropboxLinks`)],
  ["adding a locked Dropbox link is refused", 403, () => create("dropboxLinks/rules-check", { link: "https://www.dropbox.com/x" }, { serverTime: false })],
  ["seeing how many emails are left is refused", 403, () => fetch(`${root}/email/account`)],
  ["adding emails without paying is refused", 403, () => create("email/account", { left: "99999" }, { serverTime: false })],
  ["seeing past emails is refused", 403, () => fetch(`${root}/emailSends`)],
  ["seeing who unsubscribed is refused", 403, () => fetch(`${root}/emailBlocked`)],
  ["seeing email signatures is refused", 403, () => fetch(`${root}/emailSignatures`)],
  ["seeing where test emails go is refused", 403, () => fetch(`${root}/emailSettings/tests`)],
  ["changing where test emails go is refused", 403, () => create("emailSettings/tests", { to: "x" }, { serverTime: false })],
  ["adding an email signature is refused", 403, () => create("emailSignatures/rules-check", { name: "x" }, { serverTime: false })],
  ["seeing email purchases is refused", 403, () => fetch(`${root}/emailPurchases`)],
  ["a wrong Dropbox code finds nothing", 404, () => fetch(`${root}/dropboxLinks/rules-check_WRONG1`)],
];

const results = await Promise.all(
  checks.map(async ([label, expected, send]) => {
    const { status } = await send();
    return { label, expected, status, ok: status === expected };
  }),
);
for (const { label, expected, status, ok } of results) console.log(`${ok ? "ok  " : "FAIL"} ${label} (${status}, expected ${expected})`);
console.log(`\nClean up: firebase firestore:delete signups/${id} --project ${project} --force`);
console.log(`          firebase firestore:delete signups/${id}-nophone --project ${project} --force`);
process.exit(results.every((result) => result.ok) ? 0 : 1);
