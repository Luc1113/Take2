import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSignup, latestByEmail, signupsToCsv, type Signup } from "./signups.ts";

const input = { firstName: " Ana ", lastName: "  De  La Cruz ", email: " Ana@Example.COM ", phone: "631.555.0100" };
const row = (over: Partial<Signup>): Signup => ({
  id: "1", firstName: "Ana", lastName: "Cruz", email: "ana@example.com", phone: "", createdAt: new Date("2026-12-24T15:05:00Z"), ...over,
});

test("tidies names, email and US phone numbers", () => {
  assert.deepEqual(cleanSignup(input), {
    value: { firstName: "Ana", lastName: "De La Cruz", email: "ana@example.com", phone: "(631) 555-0100" },
    errors: {},
  });
  assert.equal(cleanSignup({ ...input, phone: "+1 631 555 0100" }).value.phone, "(631) 555-0100");
});

test("phone is optional and international numbers are kept", () => {
  assert.deepEqual(cleanSignup({ ...input, phone: "  " }).errors, {});
  assert.equal(cleanSignup({ ...input, phone: "+44 20 7946 0958" }).value.phone, "+44 20 7946 0958");
});

test("names every field that needs fixing", () => {
  const { errors } = cleanSignup({ firstName: "", lastName: " ", email: "ana@", phone: "call me" });
  assert.deepEqual(Object.keys(errors).sort(), ["email", "firstName", "lastName", "phone"]);
  assert.ok(cleanSignup({ ...input, phone: "123" }).errors.phone);
  assert.ok(cleanSignup({ ...input, firstName: "a".repeat(81) }).errors.firstName);
});

test("keeps the newest signup for each email, newest first", () => {
  const list = latestByEmail([
    row({ id: "old", createdAt: new Date("2026-12-01T00:00:00Z") }),
    row({ id: "other", email: "b@example.com", createdAt: new Date("2026-12-10T00:00:00Z") }),
    row({ id: "new", email: "ANA@example.com", createdAt: new Date("2026-12-20T00:00:00Z") }),
  ]);
  assert.deepEqual(list.map((item) => item.id), ["new", "other"]);
});

test("CSV has a header, New York dates, and quotes commas and quotes", () => {
  const csv = signupsToCsv([row({ lastName: 'Cruz, "Annie"', phone: "(631) 555-0100" })]);
  assert.equal(csv, '\uFEFFFirst name,Last name,Email,Phone,Joined\r\nAna,"Cruz, ""Annie""",ana@example.com,(631) 555-0100,2026-12-24 10:05\r\n');
});

test("CSV cells can never run as spreadsheet formulas", () => {
  const csv = signupsToCsv([row({ firstName: "=1+1", lastName: "@SUM(A1)", phone: "+44 20 7946 0958" })]);
  assert.ok(csv.includes("\r\n'=1+1,'@SUM(A1),ana@example.com,'+44 20 7946 0958,"));
});
