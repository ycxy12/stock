import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// data/stock.db 位于仓库根目录的 data 目录
const DB_PATH =
  process.env.STOCK_DB_PATH ??
  resolve(__dirname, "../../../data/stock.db");

let instance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (instance) return instance;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  instance = new Database(DB_PATH);
  instance.pragma("journal_mode = WAL");
  instance.pragma("foreign_keys = ON");
  return instance;
}

/** 执行建表脚本 (幂等) */
export function initSchema(db: Database.Database = getDb()): void {
  const schemaPath = resolve(__dirname, "schema.sql");
  const sql = readFileSync(schemaPath, "utf-8");
  db.exec(sql);
}

export function nowIso(): string {
  return new Date().toISOString();
}
