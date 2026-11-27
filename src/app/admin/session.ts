// Server-side helpers that read the signed session cookie. Every admin page and
// action calls one of these before doing anything, so access is decided on the server.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "../../lib/auth.ts";
import { getAdmin } from "../../lib/adminStore.ts";
import { can, type AdminUser, type Permission } from "../../lib/permissions.ts";

export async function currentAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = verifySession(token);
  if (!userId) return null;
  return await getAdmin(userId) ?? null;
}

// Use at the top of any page or action. Redirects to sign-in if nobody is logged in,
// and to the dashboard with a message if the admin lacks the permission.
export async function requirePermission(permission: Permission): Promise<AdminUser> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (!can(admin, permission)) redirect(`/admin?error=${encodeURIComponent("You do not have access to that.")}`);
  return admin;
}
