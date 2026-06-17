import { getDb, initSchema } from "../db/index.js";

function main() {
  const db = getDb();
  initSchema(db);
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as Array<{ name: string }>;
  console.log("数据库初始化完成,已创建表:");
  for (const t of tables) console.log("  -", t.name);
}

main();
