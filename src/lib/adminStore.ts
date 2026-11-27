// Admin accounts, in the "admins" collection. The owner account is created from an
// environment variable (see ensureSeeded in db.ts), only when there are no admins yet,
// so the first login never depends on a seed password sitting in the code. If the
// variable is missing, login stays disabled rather than falling back to a guessable password.
import { STAFF_DEFAULTS, type AdminUser } from "./permissions.ts";
import { collection, NO_ID } from "./db.ts";

const admins = () => collection<AdminUser>("admins");

// Names match without case, like the unique index on name.
const CASE_INSENSITIVE = { locale: "en", strength: 2 } as const;

export async function listAdmins(): Promise<AdminUser[]> {
  return (await admins()).find({}, NO_ID).sort({ _id: 1 }).toArray();
}

export async function getAdmin(id: string): Promise<AdminUser | undefined> {
  return (await (await admins()).findOne({ id }, NO_ID)) ?? undefined;
}

export async function findAdminByName(name: string): Promise<AdminUser | undefined> {
  return (await (await admins()).findOne({ name }, { ...NO_ID, collation: CASE_INSENSITIVE })) ?? undefined;
}

export async function addStaff(name: string, passwordHash: string): Promise<AdminUser> {
  const user: AdminUser = {
    id: `staff-${Date.now()}`,
    name,
    role: "staff",
    passwordHash,
    permissions: [...STAFF_DEFAULTS],
  };
  await (await admins()).insertOne({ ...user });
  return user;
}

export async function setPermissions(id: string, permissions: AdminUser["permissions"]): Promise<void> {
  await (await admins()).updateOne({ id, role: "staff" }, { $set: { permissions } });
}
