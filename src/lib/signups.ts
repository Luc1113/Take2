export type SignupInput = { firstName: string; lastName: string; email: string; phone: string };
export type Signup = SignupInput & { id: string; createdAt: Date };
export type SignupErrors = Partial<Record<keyof SignupInput, string>>;

// These limits mirror firestore.rules, which has the final say.
const NAME_MAX = 80;
const EMAIL_MAX = 254;
const PHONE_MAX = 30;
const EMAIL_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_SHAPE = /^[0-9+() .x-]*$/;

const squeeze = (text: string) => text.trim().replace(/\s+/g, " ");

function cleanPhone(raw: string) {
  const phone = squeeze(raw).replace(/\s*ext\.?\s*/i, " x");
  const digits = phone.replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  const isForeign = phone.startsWith("+") && !digits.startsWith("1");
  if (national.length !== 10 || isForeign || !PHONE_SHAPE.test(phone) || phone.includes("x")) return phone;
  return `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
}

export function cleanSignup(input: SignupInput): { value: SignupInput; errors: SignupErrors } {
  const value = {
    firstName: squeeze(input.firstName),
    lastName: squeeze(input.lastName),
    email: input.email.trim().toLowerCase(),
    phone: cleanPhone(input.phone),
  };
  const errors: SignupErrors = {};

  if (!value.firstName) errors.firstName = "Enter your first name.";
  else if (value.firstName.length > NAME_MAX) errors.firstName = "That first name is too long.";

  if (!value.lastName) errors.lastName = "Enter your last name.";
  else if (value.lastName.length > NAME_MAX) errors.lastName = "That last name is too long.";

  if (!EMAIL_SHAPE.test(value.email) || value.email.length > EMAIL_MAX) {
    errors.email = "Enter a full email address, like name@example.com.";
  }

  const digits = value.phone.replace(/\D/g, "").length;
  if (value.phone && (!PHONE_SHAPE.test(value.phone) || digits < 7 || digits > 15 || value.phone.length > PHONE_MAX)) {
    errors.phone = "Enter a full phone number, or leave it blank.";
  }
  return { value, errors };
}

/** What's saved and shown for a name nobody gave. */
export const NO_NAME = "-";
export const givenName = (name: string) => (squeeze(name) === NO_NAME ? "" : name);
export const fullName = ({ firstName, lastName }: Pick<Signup, "firstName" | "lastName">) => [firstName, lastName].filter(givenName).join(" ") || NO_NAME;

export const sameEmail = (signups: Signup[], email: string) => signups.filter((item) => item.email.toLowerCase() === email.trim().toLowerCase());

/** Checks an edit made in the admin, where only the email is needed. `others` is everyone else on the list. */
export function cleanSignupEdit(input: SignupInput, others: Signup[]): { value: SignupInput; errors: SignupErrors } {
  const { value, errors } = cleanSignup({
    firstName: squeeze(input.firstName) || NO_NAME, lastName: squeeze(input.lastName) || NO_NAME, email: input.email, phone: givenName(input.phone),
  });
  if (!errors.email && sameEmail(others, value.email).length) errors.email = "That email is already on the list.";
  return { value, errors };
}

/** One signup per email address, newest first. */
export function latestByEmail(signups: Signup[]): Signup[] {
  const seen = new Set<string>();
  return [...signups]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .filter(({ email }) => {
      const key = email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Spreadsheets run cells that start with these characters as formulas. A leading apostrophe keeps them as text.
const csvCell = (text: string) => {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const joined = (date: Date) =>
  date.toLocaleString("sv-SE", { timeZone: "America/New_York", dateStyle: "short", timeStyle: "short" });

export function signupsToCsv(signups: Signup[]): string {
  const rows = signups.map((item) => [givenName(item.firstName), givenName(item.lastName), item.email, item.phone, joined(item.createdAt)]);
  // The leading mark tells Excel the file is UTF-8, so accented names survive.
  return `\uFEFF${[["First name", "Last name", "Email", "Phone", "Joined"], ...rows].map((row) => `${row.map(csvCell).join(",")}\r\n`).join("")}`;
}
