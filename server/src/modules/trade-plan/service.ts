import { z } from "zod";
import { getDb, nowIso } from "../../db/index.js";
import { NotFoundError } from "../../common/errors.js";
import { offset, parsePageQuery } from "../../common/pagination.js";
import { page, type PageResult } from "../../common/response.js";

export const PlanType = z.enum([
  "trend_repair",
  "breakout",
  "earnings_preview",
  "cycle_reversal",
  "value_repair",
]);
export const PlanStatus = z.enum([
  "pending",
  "executed",
  "cancelled",
  "expired",
]);

export const createTradePlanSchema = z.object({
  symbol: z.string().min(1, "股票代码必填"),
  name: z.string().min(1, "股票名称必填"),
  planType: PlanType,
  buyReason: z.string().min(1, "买入理由必填"),
  buyPriceMin: z.number().optional(),
  buyPriceMax: z.number().optional(),
  stopLossPrice: z.number({ required_error: "止损价必填" }),
  targetPrice1: z.number({ required_error: "目标价1必填" }),
  targetPrice2: z.number().optional(),
  planPositionRatio: z.number({ required_error: "计划仓位必填" }),
  invalidCondition: z.string().optional(),
  status: PlanStatus.optional(),
});

export const updateTradePlanSchema = createTradePlanSchema.partial();
export const updatePlanStatusSchema = z.object({ status: PlanStatus });

export type CreateTradePlanReq = z.infer<typeof createTradePlanSchema>;
export type UpdateTradePlanReq = z.infer<typeof updateTradePlanSchema>;

export interface TradePlan {
  id: number;
  symbol: string;
  name: string;
  planType: string;
  buyReason: string;
  buyPriceMin: number | null;
  buyPriceMax: number | null;
  stopLossPrice: number | null;
  targetPrice1: number | null;
  targetPrice2: number | null;
  planPositionRatio: number | null;
  invalidCondition: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const COLS = `id, symbol, name, plan_type AS planType, buy_reason AS buyReason,
  buy_price_min AS buyPriceMin, buy_price_max AS buyPriceMax,
  stop_loss_price AS stopLossPrice, target_price_1 AS targetPrice1,
  target_price_2 AS targetPrice2, plan_position_ratio AS planPositionRatio,
  invalid_condition AS invalidCondition, status,
  created_at AS createdAt, updated_at AS updatedAt`;

export function listTradePlans(
  query: Record<string, unknown>,
): PageResult<TradePlan> {
  const db = getDb();
  const p = parsePageQuery(query);
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (query.status) {
    where.push("status = @status");
    params.status = query.status;
  }
  if (query.planType) {
    where.push("plan_type = @planType");
    params.planType = query.planType;
  }
  if (query.keyword) {
    where.push("(symbol LIKE @kw OR name LIKE @kw)");
    params.kw = `%${query.keyword}%`;
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM trade_plan ${whereSql}`)
    .get(params) as { c: number };

  const records = db
    .prepare(
      `SELECT ${COLS} FROM trade_plan ${whereSql}
       ORDER BY created_at DESC LIMIT @limit OFFSET @off`,
    )
    .all({ ...params, limit: p.pageSize, off: offset(p) }) as TradePlan[];

  return page(records, total.c, p.pageNum, p.pageSize);
}

export function getTradePlan(id: number): TradePlan {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM trade_plan WHERE id = ?`)
    .get(id) as TradePlan | undefined;
  if (!row) throw new NotFoundError("交易计划不存在");
  return row;
}

export function createTradePlan(req: CreateTradePlanReq): TradePlan {
  const db = getDb();
  const ts = nowIso();
  const info = db
    .prepare(
      `INSERT INTO trade_plan
       (symbol, name, plan_type, buy_reason, buy_price_min, buy_price_max,
        stop_loss_price, target_price_1, target_price_2, plan_position_ratio,
        invalid_condition, status, created_at, updated_at)
       VALUES (@symbol, @name, @planType, @buyReason, @buyPriceMin, @buyPriceMax,
        @stopLossPrice, @targetPrice1, @targetPrice2, @planPositionRatio,
        @invalidCondition, @status, @ts, @ts)`,
    )
    .run({
      symbol: req.symbol,
      name: req.name,
      planType: req.planType,
      buyReason: req.buyReason,
      buyPriceMin: req.buyPriceMin ?? null,
      buyPriceMax: req.buyPriceMax ?? null,
      stopLossPrice: req.stopLossPrice ?? null,
      targetPrice1: req.targetPrice1 ?? null,
      targetPrice2: req.targetPrice2 ?? null,
      planPositionRatio: req.planPositionRatio ?? null,
      invalidCondition: req.invalidCondition ?? null,
      status: req.status ?? "pending",
      ts,
    });
  return getTradePlan(Number(info.lastInsertRowid));
}

export function updateTradePlan(
  id: number,
  req: UpdateTradePlanReq,
): TradePlan {
  const db = getDb();
  getTradePlan(id);
  const fields: Record<string, string> = {
    symbol: "symbol",
    name: "name",
    planType: "plan_type",
    buyReason: "buy_reason",
    buyPriceMin: "buy_price_min",
    buyPriceMax: "buy_price_max",
    stopLossPrice: "stop_loss_price",
    targetPrice1: "target_price_1",
    targetPrice2: "target_price_2",
    planPositionRatio: "plan_position_ratio",
    invalidCondition: "invalid_condition",
    status: "status",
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
  db.prepare(`UPDATE trade_plan SET ${sets.join(", ")} WHERE id = @id`).run(
    params,
  );
  return getTradePlan(id);
}

export function updateTradePlanStatus(id: number, status: string): TradePlan {
  const db = getDb();
  getTradePlan(id);
  db.prepare(
    "UPDATE trade_plan SET status = ?, updated_at = ? WHERE id = ?",
  ).run(status, nowIso(), id);
  return getTradePlan(id);
}

export function deleteTradePlan(id: number): void {
  const db = getDb();
  getTradePlan(id);
  db.prepare("DELETE FROM trade_plan WHERE id = ?").run(id);
}
