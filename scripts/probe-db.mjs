/**
 * Finds the working Supabase pooler endpoint for a project by attempting a real
 * connection. Credentials come from argv and are never printed.
 *
 *   node scripts/probe-db.mjs <project-ref> <password> [region ...]
 */
import postgres from "postgres";

const [ref, password, ...regions] = process.argv.slice(2);
if (!ref || !password) {
  console.error("usage: probe-db.mjs <project-ref> <password> [region ...]");
  process.exit(2);
}

const candidates = (regions.length ? regions : ["ap-south-1"]).flatMap((r) => [
  `aws-0-${r}.pooler.supabase.com`,
  `aws-1-${r}.pooler.supabase.com`,
]);

for (const host of candidates) {
  const url = `postgresql://postgres.${ref}:${encodeURIComponent(password)}@${host}:6543/postgres`;
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    ssl: "require",
    connect_timeout: 12,
    idle_timeout: 5,
  });
  const t = Date.now();
  try {
    const [row] = await sql`select current_database() as db, version() as v`;
    console.log(`OK   ${host}  (${Date.now() - t} ms)`);
    console.log(`     database: ${row.db}`);
    console.log(`     ${String(row.v).split(",")[0]}`);
    console.log(`\nWORKING_HOST=${host}`);
    await sql.end({ timeout: 5 });
    process.exit(0);
  } catch (err) {
    const msg = String(err?.message || err).replace(/\s+/g, " ").slice(0, 80);
    console.log(`FAIL ${host}  (${Date.now() - t} ms)  ${msg}`);
    try {
      await sql.end({ timeout: 2 });
    } catch {
      /* ignore */
    }
  }
}
console.log("\nno endpoint accepted the connection");
process.exit(1);
