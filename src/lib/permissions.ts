// What each admin can do. The owner always has everything and cannot be restricted.
// Lower levels get the defaults below, and the owner changes them on the Team page.
// Defaults are restrictive: money and admin management start switched off.

export const PERMISSIONS = [
  "manage_products",
  "manage_sets",
  "manage_bundles",
  "view_orders",
  "confirm_payments",
  "mark_shipped",
  "cancel_orders",
  "approve_wholesalers",
  "view_monthly_files",
  "edit_bank_details",
  "manage_admins",
  "view_activity",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  manage_products: "Add and edit products and photos",
  manage_sets: "Build and change sets",
  manage_bundles: "Manage wholesale bundles",
  view_orders: "View orders",
  confirm_payments: "Confirm bank transfers",
  mark_shipped: "Mark orders shipped",
  cancel_orders: "Cancel orders",
  approve_wholesalers: "Approve wholesale accounts",
  view_monthly_files: "Download monthly files",
  edit_bank_details: "Change bank details",
  manage_admins: "Add admins and set their access",
  view_activity: "See the activity log",
};

export const STAFF_DEFAULTS: Permission[] = ["view_orders", "mark_shipped"];

export type Role = "owner" | "staff";

export interface AdminUser {
  id: string;
  name: string;
  role: Role;
  passwordHash: string; // scrypt, see auth.ts; never the password itself
  permissions: Permission[]; // ignored for the owner
}

export function can(user: Pick<AdminUser, "role" | "permissions">, permission: Permission): boolean {
  if (user.role === "owner") return true;
  return user.permissions.includes(permission);
}
