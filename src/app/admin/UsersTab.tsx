import { useCallback, useEffect, useState } from "react";
import { CircleCheck, CircleSlash, Crown, Pencil, PencilLine, Plus, Search } from "lucide-react";
import { listAdmins, removeAdmin, saveAdmin, type AdminInput, type AdminUser, type Role } from "../../lib/adminApi";
import { dateAndTime, shortDate } from "./outreach";
import { Avatar, ConfirmButton, EditorModal, Field, iconButton, inputStyle, PageTitle, PhotoPicker, primaryButton, Problem } from "./ui";

const ROLES: { id: Role; label: string }[] = [{ id: "owner", label: "Owner" }, { id: "editor", label: "Editor" }];

export function UsersTab({ myEmail }: { myEmail: string }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Role | "all">("all");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try { setUsers(await listAdmins()); } catch { setFailed(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const all = users ?? [];
  const active = all.filter((user) => user.active).length;
  const search = query.trim().toLowerCase();
  const visible = all.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(search) && (role === "all" || user.role === role) && (status === "all" || user.active === (status === "active")));

  const handleRemove = async (user: AdminUser) => {
    setProblem(null);
    try {
      await removeAdmin(user.email);
      setUsers(all.filter((item) => item.email !== user.email));
    } catch {
      setProblem(`Couldn't remove ${user.name}. Please try again.`);
    }
  };

  return (
    <>
      <PageTitle title="Users" note="Who can sign in here, and what they can do." />
      {(failed || problem) && <div className="mt-6"><Problem onRetry={failed ? load : undefined}>{problem ?? "The users didn't load. Check your connection."}</Problem></div>}
      {!users && !failed && <p role="status" className="mt-8 text-white/70">Loading...</p>}
      {users && <>
        <dl className="mt-6 grid grid-cols-3 gap-px border border-white/15 bg-white/15">
          {[["total", all.length], ["active", active], ["inactive", all.length - active]].map(([label, count]) => (
            <div key={label} className="flex flex-row-reverse items-baseline justify-end gap-2.5 bg-[#0a0a0a] px-4 py-4 sm:px-5"><dt className="text-white/75">{label}</dt><dd className="text-3xl font-medium">{count}</dd></div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="relative min-w-0 flex-1 basis-56">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
            <input type="search" aria-label="Search users" placeholder="Search users" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputStyle} pl-10`} />
          </div>
          <select aria-label="Filter by role" value={role} onChange={(event) => setRole(event.target.value as Role | "all")} className={`${inputStyle} w-auto!`}>
            <option value="all">All roles</option>{ROLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className={`${inputStyle} w-auto!`}>
            <option value="all">All status</option><option value="active">Active</option><option value="inactive">Inactive</option>
          </select>
          <button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" />Add user</button>
        </div>
        {!visible.length && <p className="mt-6 text-white/75">No users match.</p>}
        <ul className="mt-4 divide-y divide-white/10 border border-white/15 empty:hidden">
          {visible.map((user) => (
            <li key={user.email} className="grid items-center gap-x-5 gap-y-3 p-4 lg:grid-cols-[minmax(0,1fr)_6.5rem_7rem_10.5rem_auto]">
              <div className="flex min-w-0 items-center gap-3.5">
                <Avatar name={user.name} photo={user.photo || user.googlePhoto} />
                <div className="min-w-0">
                  <p className="break-words font-medium">{user.name}{user.email === myEmail && <span className="font-normal text-white/65"> (you)</span>}</p>
                  <p className="break-all text-white/70">{user.email}</p>
                  <p className="text-sm text-white/65">{user.lastSignInAt ? `Last signed in ${dateAndTime(user.lastSignInAt)}` : "Hasn't signed in yet"}</p>
                </div>
              </div>
              <p className="flex items-center gap-2">{user.role === "owner" ? <Crown className="h-4 w-4 text-red-400" /> : <PencilLine className="h-4 w-4 text-white/65" />}{user.role === "owner" ? "Owner" : "Editor"}</p>
              <p className={`flex items-center gap-2 ${user.active ? "" : "text-white/65"}`}>{user.active ? <CircleCheck className="h-4 w-4 text-emerald-400" /> : <CircleSlash className="h-4 w-4" />}{user.active ? "Active" : "Inactive"}</p>
              <p className="text-white/75">{user.createdAt && `Added ${shortDate(user.createdAt)}`}</p>
              <div className="flex items-center justify-end lg:min-w-28">
                <button type="button" aria-label={`Edit ${user.name}`} onClick={() => setEditing(user)} className={iconButton}><Pencil className="h-4 w-4" /></button>
                {user.email !== myEmail && <ConfirmButton label="Remove" confirmLabel="Remove for good" ariaLabel={`Remove ${user.name}`} onConfirm={() => handleRemove(user)} />}
              </div>
            </li>
          ))}
        </ul>
      </>}
      {editing && <UserEditor user={editing === "new" ? null : editing} isMe={editing !== "new" && editing.email === myEmail} taken={all.map((user) => user.email)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}
    </>
  );
}

const BLANK: AdminInput = { name: "", email: "", photo: "", role: "editor", active: true };

function UserEditor({ user, isMe, taken, onClose, onSaved }: { user: AdminUser | null; isMe: boolean; taken: string[]; onClose: () => void; onSaved: () => void }) {
  const [start] = useState<AdminInput>(() => user ? { name: user.name, email: user.email, photo: user.photo, role: user.role, active: user.active } : BLANK);
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const set = <K extends keyof AdminInput>(key: K, value: AdminInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = async () => {
    const value = { ...form, name: form.name.trim().replace(/\s+/g, " "), email: form.email.trim().toLowerCase() };
    const found: typeof errors = {};
    if (!value.name || value.name.length > 80) found.name = "Enter a name.";
    if (!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(value.email)) found.email = "Enter a full email address.";
    else if (value.email !== user?.email && taken.includes(value.email)) found.email = "Someone already uses that email.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setProblem(null);
    try {
      await saveAdmin(value, user);
      onSaved();
    } catch {
      setBusy(false);
      setProblem("That didn't save. Check your connection and try again.");
    }
  };

  return (
    <EditorModal title={user ? "Edit user" : "Add user"} submitLabel="Save" dirty={JSON.stringify(form) !== JSON.stringify(start)} busy={busy} problem={problem} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Name" error={errors.name}>{(props) => <input {...props} value={form.name} onChange={(event) => set("name", event.target.value)} className={inputStyle} />}</Field>
      <Field label="Google email" error={errors.email} hint={isMe ? "You can't change your own email." : user ? undefined : "They sign in at take2company.com/admin with this account. Send them the link, because the site doesn't email them."}>
        {(props) => <input {...props} type="email" autoCapitalize="none" disabled={isMe} value={form.email} onChange={(event) => set("email", event.target.value)} className={inputStyle} />}
      </Field>
      <PhotoPicker photo={form.photo} onChange={(photo) => set("photo", photo)} longestSide={200} maxCharacters={50000}>
        <Avatar name={form.name || "?"} photo={form.photo || (user?.googlePhoto ?? "")} className="h-16 w-16 text-2xl" />
      </PhotoPicker>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Role" hint={form.role === "owner" ? "Can do everything, including managing users." : "Can do everything except manage users."}>{(props) => (
          <select {...props} disabled={isMe} value={form.role} onChange={(event) => set("role", event.target.value as Role)} className={inputStyle}>{ROLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select>
        )}</Field>
        <Field label="Status" hint={isMe ? "Another owner has to change your role or status." : form.active ? undefined : "They can't sign in while inactive."}>{(props) => (
          <select {...props} disabled={isMe} value={form.active ? "active" : "inactive"} onChange={(event) => set("active", event.target.value === "active")} className={inputStyle}><option value="active">Active</option><option value="inactive">Inactive</option></select>
        )}</Field>
      </div>
    </EditorModal>
  );
}
