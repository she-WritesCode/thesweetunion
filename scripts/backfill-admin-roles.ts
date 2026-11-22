/**
 * Migration script: give every existing admin login the "admin" role.
 *
 * Needed once, BEFORE deploying the usher role: the admin sidebar now shows
 * collections only to users whose role is in the allowed list, so logins with
 * no role would lose their menus.
 *
 * Usage:
 *   pnpm db:backfill-admin-roles
 */

import postgres from "postgres";
import { backupDatabase, loadEnv } from "./backup-db.ts";

loadEnv();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL not set. Check your .env.local file.");
  process.exit(1);
}

const sql = postgres(DATABASE_URL, { ssl: "prefer" });

function parseData(data: any) {
  while (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      break;
    }
  }
  return data && typeof data === "object" ? data : {};
}

async function main() {
  await backupDatabase("pre-backfill-admin-roles");

  const cols = await sql`
    SELECT column_name FROM information_schema.columns WHERE table_name = 'collection_admins'
  `;
  const hasRoleColumn = cols.some((c) => c.column_name === "role");

  const rows = await sql.unsafe(`SELECT * FROM "collection_admins"`);
  console.log(`📋 Found ${rows.length} admin record(s).`);

  let updated = 0;
  for (const row of rows) {
    const data = parseData(row.data);
    const current = data.role ?? (hasRoleColumn ? row.role : undefined);
    if (current) {
      console.log(`  • ${data.email ?? row.email ?? row.id}: already "${current}"`);
      continue;
    }
    data.role = "admin";
    await sql`UPDATE "collection_admins" SET data = ${sql.json(data)}, updated_at = CURRENT_TIMESTAMP WHERE id = ${row.id}`;
    if (hasRoleColumn) await sql`UPDATE "collection_admins" SET role = 'admin' WHERE id = ${row.id}`;
    console.log(`  ✓ ${data.email ?? row.email ?? row.id}: set to "admin"`);
    updated++;
  }
  console.log(`\n✅ Done. Updated ${updated} admin(s).`);
  await sql.end();
}

main().catch(async (err) => {
  console.error("❌ Failed:", err);
  await sql.end();
  process.exit(1);
});
