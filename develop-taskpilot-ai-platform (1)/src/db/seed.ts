import "dotenv/config";
import { ensureDemoUserSeeded } from "@/lib/seed-demo";
import { pool } from "./index";

async function main() {
  const user = await ensureDemoUserSeeded();
  console.log(`Seeded TaskPilot AI demo workspace for ${user.email} (${user.id})`);
  await pool.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
