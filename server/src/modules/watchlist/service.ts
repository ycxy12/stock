import { z } from "zod";
import { getDb, nowIso } from "../../db/index.js";
import { NotFoundError } from "../../common/errors.js";
import { offset, parsePageQuery } from "../../common/pagination.js";
import { page, type PageResult } from "../../common/response.js";

export const WatchStatus = z.enum([
  "watching",
  "waiting",
  "holding",
  "sold",
  "disabled",
]);
export const RiskLevel = z.enum(["low", "medium", "high"]);

export const createWatchlistSchema = z.object({
  symbol: z.string().min(1, "股票代码必填"),
  name: z.string().min(1, "股票名称必填"),
  market: z.string().optional(),
  industry: z.string().optional(),
  theme: z.string().optional(),
  logic: z.string().optional(),
  status: WatchStatus.optional(),
  riskLevel: RiskLevel.optional(),
  remark: z.string().optional(),
});

export const updateWatchlistSchema = createWatchlistSchema.partial();
export const updateStatusSchema = z.object({ status: WatchStatus });

export type CreateWatchlistReq = z.infer<typeof createWatchlistSchema>;
export type UpdateWatchlistReq = z.infer<typeof updateWatchlistSchema>;

export interface Watchlist {
  id: number;
  symbol: string;
  name: string;
  market: string | null;
  industry: string | null;
  theme: string | null;
  logic: string | null;
  status: string;
  riskLevel: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
}

const COLS = `id, symbol, name, market, industry, theme, logic, status,
  risk_level AS riskLevel, remark, created_at AS createdAt, updated_at AS updatedAt`;

export interface ListFilter {
  status?: string;
  industry?: string;
  riskLevel?: string;
  keyword?: string;
}

export function listWatchlist(
  query: Record<string, unknown>,
): PageResult<Watchlist> {
  const db = getDb();
  const p = parsePageQuery(query);
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (query.status) {
    where.push("status = @status");
    params.status = query.status;
  }
  if (query.industry) {
    where.push("industry = @industry");
    params.industry = query.industry;
  }
  if (query.riskLevel) {
    where.push("risk_level = @riskLevel");
    params.riskLevel = query.riskLevel;
  }
  if (query.keyword) {
    where.push("(symbol LIKE @kw OR name LIKE @kw)");
    params.kw = `%${query.keyword}%`;
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM watchlist ${whereSql}`)
    .get(params) as { c: number };

  const records = db
    .prepare(
      `SELECT ${COLS} FROM watchlist ${whereSql}
       ORDER BY updated_at DESC LIMIT @limit OFFSET @off`,
    )
    .all({ ...params, limit: p.pageSize, off: offset(p) }) as Watchlist[];

  return page(records, total.c, p.pageNum, p.pageSize);
}

export function getWatchlist(id: number): Watchlist {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM watchlist WHERE id = ?`)
    .get(id) as Watchlist | undefined;
  if (!row) throw new NotFoundError("股票池记录不存在");
  return row;
}

export function createWatchlist(req: CreateWatchlistReq): Watchlist {
  const db = getDb();
  const ts = nowIso();
  const info = db
    .prepare(
      `INSERT INTO watchlist
       (symbol, name, market, industry, theme, logic, status, risk_level, remark, created_at, updated_at)
       VALUES (@symbol, @name, @market, @industry, @theme, @logic, @status, @riskLevel, @remark, @ts, @ts)`,
    )
    .run({
      symbol: req.symbol,
      name: req.name,
      market: req.market ?? null,
      industry: req.industry ?? null,
      theme: req.theme ?? null,
      logic: req.logic ?? null,
      status: req.status ?? "watching",
      riskLevel: req.riskLevel ?? "medium",
      remark: req.remark ?? null,
      ts,
    });
  return getWatchlist(Number(info.lastInsertRowid));
}

export function updateWatchlist(
  id: number,
  req: UpdateWatchlistReq,
): Watchlist {
  const db = getDb();
  getWatchlist(id);
  const fields: Record<string, string> = {
    symbol: "symbol",
    name: "name",
    market: "market",
    industry: "industry",
    theme: "theme",
    logic: "logic",
    status: "status",
    riskLevel: "risk_level",
    remark: "remark",
  };
  const sets: string[] = [];
  const params: Record<string, unknown> = { id, ts: nowIso() };
  for (const [key, col] of Object.entries(fields)) {
    if (key in req && (req as Record<string, unknown>)[key] !== undefined) {
      sets.push(`${col} = @${key}`);
      params[key] = (req as Record<string, unknown>)[key];
    }
  }
  sets.push("updated_at = @ts");
  db.prepare(`UPDATE watchlist SET ${sets.join(", ")} WHERE id = @id`).run(
    params,
  );
  return getWatchlist(id);
}

export function updateWatchlistStatus(id: number, status: string): Watchlist {
  const db = getDb();
  getWatchlist(id);
  db.prepare(
    "UPDATE watchlist SET status = ?, updated_at = ? WHERE id = ?",
  ).run(status, nowIso(), id);
  return getWatchlist(id);
}

export function deleteWatchlist(id: number): void {
  const db = getDb();
  getWatchlist(id);
  db.prepare("DELETE FROM watchlist WHERE id = ?").run(id);
}
