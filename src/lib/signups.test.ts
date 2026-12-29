import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanSignup, cleanSignupEdit, fullName, latestByEmail, sameEmail, signupsToCsv, type Signup,
} from "./signups.ts";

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

const person = (over: Partial<Signup> = {}): Signup => ({ id: "1", firstName: "Ana", lastName: "Cruz", email: "ana@example.com", phone: "", createdAt: new Date("2026-12-01T12:00:00Z"), ...over });

test("an edited person can go without a name or phone, and a missing name is saved as a dash", () => {
  assert.deepEqual(cleanSignupEdit({ firstName: " ", lastName: "", email: " Ana@Example.com ", phone: "" }, []), {
    value: { firstName: "-", lastName: "-", email: "ana@example.com", phone: "" }, errors: {},
  });
  assert.deepEqual(cleanSignupEdit({ firstName: "Ana", lastName: "-", email: "ana@example.com", phone: "-" }, []).value, { firstName: "Ana", lastName: "-", email: "ana@example.com", phone: "" });
});

test("an edit still checks the email and phone", () => {
  assert.ok(cleanSignupEdit({ ...person(), email: "ana@" }, []).errors.email);
  assert.ok(cleanSignupEdit({ ...person(), phone: "12" }, []).errors.phone);
  assert.ok(cleanSignupEdit({ ...person(), firstName: "a".repeat(81) }, []).errors.firstName);
  assert.equal(cleanSignupEdit({ ...person(), phone: "6315550100" }, []).value.phone, "(631) 555-0100");
});

test("an edit can't take an email someone else already has", () => {
  const list = [person(), person({ id: "2", email: "Bo@example.com" })];
  assert.match(cleanSignupEdit({ ...person(), email: "bo@example.com" }, list.slice(1)).errors.email!, /already on the list/);
  assert.deepEqual(cleanSignupEdit(person(), list.slice(1)).errors, {});
});

test("every signup with the same email is found, however it's typed", () => {
  const list = [person(), person({ id: "2", email: "ANA@example.com" }), person({ id: "3", email: "bo@example.com" })];
  assert.deepEqual(sameEmail(list, "Ana@example.com").map(({ id }) => id), ["1", "2"]);
});

test("a missing name reads as one dash", () => {
  assert.equal(fullName(person()), "Ana Cruz");
  assert.equal(fullName(person({ lastName: "-" })), "Ana");
  assert.equal(fullName(person({ firstName: "-", lastName: "-" })), "-");
});

test("a missing name is an empty cell in the CSV, so nobody gets an email that says Hi -", () => {
  assert.match(signupsToCsv([person({ firstName: "-", lastName: "-" })]), /\r\n,,ana@example\.com,,/);
});
