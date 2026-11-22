import { defineCollection, defineSelectField, defineTextField } from "@dyrected/core";
import { generalFields } from "./utils.ts";

/**
 * Roles
 * - admin: the couple / trusted delegates. Full access.
 * - usher: door staff. Can only use the Check-ins scanner (see dyrected.config.ts
 *   navigation + server/utils/require-admin.ts).
 *
 * Every admin login must have role "admin" (run `pnpm db:backfill-admin-roles`
 * for existing accounts). The admin sidebar only shows items to roles it lists.
 */
export const ADMIN_ROLES = [
  { label: "Admin (full access)", value: "admin" },
  { label: "Usher (check-in only)", value: "usher" },
];

export const admins = defineCollection({
  slug: "admins",
  auth: true,
  labels: { singular: "Admin", plural: "Admins" },
  admin: { useAsTitle: "name" },
  detail: false,
  fields: [
    defineTextField({ name: "name", label: "Name" }),
    defineSelectField({
      name: "role",
      label: "Role",
      options: ADMIN_ROLES,
      defaultValue: "usher",
      admin: { description: "Ushers can only see the check-in scanner." },
      // Only non-ushers may change roles.
      access: { update: "user.role != 'usher'" },
    }),
    ...generalFields,
  ],
});
