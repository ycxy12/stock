import { z } from "zod";
import { getDb, nowIso } from "../../db/index.js";
import { NotFoundError } from "../../common/errors.js";
import { offset, parsePageQuery } from "../../common/pagination.js";
import { page, type PageResult } from "../../common/response.js";
import { recalculatePositions } from "../position/service.js";
import { computeRealizedTrades } from "../../common/realized.js";

export const Direction = z.enum(["buy", "sell"]);

export const createTradeRecordSchema = z.object({
  planId: z.number().optional(),
  symbol: z.string().min(1, "股票代码必填"),
  name: z.string().min(1, "股票名称必填"),
  direction: Direction,
  tradeDate: z.string().min(1, "交易日期必填"),
  price: z.number().positive("价格必须大于0"),
  shares: z.number().int().positive("数量必须为正整数"),
  fee: z.number().nonnegative().optional(),
  tax: z.number().nonnegative().optional(),
  reason: z.string().optional(),
  isPlanTrade: z.boolean(),
});

export const updateTradeRecordSchema = createTradeRecordSchema.partial();

export type CreateTradeRecordReq = z.infer<typeof createTradeRecordSchema>;
export type UpdateTradeRecordReq = z.infer<typeof updateTradeRecordSchema>;

export interface TradeRecord {
  id: number;
  planId: number | null;
  symbol: string;
  name: string;
  direction: string;
  tradeDate: string;
  price: number;
  shares: number;
  amount: number;
  fee: number;
  tax: number;
  reason: string | null;
  isPlanTrade: number;
  createdAt: string;
  updatedAt: string;
}

const COLS = `id, plan_id AS planId, symbol, name, direction,
  trade_date AS tradeDate, price, shares, amount, fee, tax, reason,
  is_plan_trade AS isPlanTrade, created_at AS createdAt, updated_at AS updatedAt`;

export function listTradeRecords(
  query: Record<string, unknown>,
): PageResult<TradeRecord> {
  const db = getDb();
  const p = parsePageQuery(query);
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (query.symbol) {
    where.push("symbol = @symbol");
    params.symbol = query.symbol;
  }
  if (query.direction) {
    where.push("direction = @direction");
    params.direction = query.direction;
  }
  if (query.isPlanTrade !== undefined && query.isPlanTrade !== "") {
    where.push("is_plan_trade = @isPlanTrade");
    params.isPlanTrade =
      query.isPlanTrade === "true" || query.isPlanTrade === "1" ? 1 : 0;
  }
  if (query.startDate) {
    where.push("trade_date >= @startDate");
    params.startDate = query.startDate;
  }
  if (query.endDate) {
    where.push("trade_date <= @endDate");
    params.endDate = query.endDate;
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM trade_record ${whereSql}`)
    .get(params) as { c: number };

  const records = db
    .prepare(
      `SELECT ${COLS} FROM trade_record ${whereSql}
       ORDER BY trade_date DESC, id DESC LIMIT @limit OFFSET @off`,
    )
    .all({ ...params, limit: p.pageSize, off: offset(p) }) as TradeRecord[];

  return page(records, total.c, p.pageNum, p.pageSize);
}

export function getTradeRecord(id: number): TradeRecord {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM trade_record WHERE id = ?`)
    .get(id) as TradeRecord | undefined;
  if (!row) throw new NotFoundError("交易记录不存在");
  return row;
}

export function createTradeRecord(req: CreateTradeRecordReq): TradeRecord {
  const db = getDb();
  const ts = nowIso();
  const amount = req.price * req.shares;
  const info = db
    .prepare(
      `INSERT INTO trade_record
       (plan_id, symbol, name, direction, trade_date, price, shares, amount,
        fee, tax, reason, is_plan_trade, created_at, updated_at)
       VALUES (@planId, @symbol, @name, @direction, @tradeDate, @price, @shares,
        @amount, @fee, @tax, @reason, @isPlanTrade, @ts, @ts)`,
    )
    .run({
      planId: req.planId ?? null,
      symbol: req.symbol,
      name: req.name,
      direction: req.direction,
      tradeDate: req.tradeDate,
      price: req.price,
      shares: req.shares,
      amount,
      fee: req.fee ?? 0,
      tax: req.tax ?? 0,
      reason: req.reason ?? null,
      isPlanTrade: req.isPlanTrade ? 1 : 0,
      ts,
    });
  recalculatePositions();
  return getTradeRecord(Number(info.lastInsertRowid));
}

export function updateTradeRecord(
  id: number,
  req: UpdateTradeRecordReq,
): TradeRecord {
  const db = getDb();
  const existing = getTradeRecord(id);
  const price = req.price ?? existing.price;
  const shares = req.shares ?? existing.shares;
  const fields: Record<string, unknown> = {
    plan_id: req.planId !== undefined ? req.planId : existing.planId,
    symbol: req.symbol ?? existing.symbol,
    name: req.name ?? existing.name,
    direction: req.direction ?? existing.direction,
    trade_date: req.tradeDate ?? existing.tradeDate,
    price,
    shares,
    amount: price * shares,
    fee: req.fee ?? existing.fee,
    tax: req.tax ?? existing.tax,
    reason: req.reason !== undefined ? req.reason : existing.reason,
    is_plan_trade:
      req.isPlanTrade !== undefined
        ? req.isPlanTrade
          ? 1
          : 0
        : existing.isPlanTrade,
    updated_at: nowIso(),
    id,
  };
  db.prepare(
    `UPDATE trade_record SET plan_id=@plan_id, symbol=@symbol, name=@name,
     direction=@direction, trade_date=@trade_date, price=@price, shares=@shares,
     amount=@amount, fee=@fee, tax=@tax, reason=@reason,
     is_plan_trade=@is_plan_trade, updated_at=@updated_at WHERE id=@id`,
  ).run(fields);
  recalculatePositions();
  return getTradeRecord(id);
}

export function deleteTradeRecord(id: number): void {
  const db = getDb();
  getTradeRecord(id);
  db.prepare("DELETE FROM trade_record WHERE id = ?").run(id);
  recalculatePositions();
}

export interface TradeStatistics {
  totalTrades: number;
  buyCount: number;
  sellCount: number;
  planTradeCount: number;
  executionPlanRate: number;
  totalFee: number;
  totalTax: number;
  realizedTradeCount: number;
  winCount: number;
  winRate: number;
  avgProfit: number;
  avgLoss: number;
  maxSingleLoss: number;
  realizedPnl: number;
}

export function tradeStatistics(): TradeStatistics {
  const db = getDb();
  const base = db
    .prepare(
      `SELECT
        COUNT(*) AS totalTrades,
        SUM(CASE WHEN direction='buy' THEN 1 ELSE 0 END) AS buyCount,
        SUM(CASE WHEN direction='sell' THEN 1 ELSE 0 END) AS sellCount,
        SUM(CASE WHEN is_plan_trade=1 THEN 1 ELSE 0 END) AS planTradeCount,
        COALESCE(SUM(fee),0) AS totalFee,
        COALESCE(SUM(tax),0) AS totalTax
       FROM trade_record`,
    )
    .get() as {
    totalTrades: number;
    buyCount: number;
    sellCount: number;
    planTradeCount: number;
    totalFee: number;
    totalTax: number;
  };

  const realized = computeRealizedTrades();
  const wins = realized.filter((r) => r.pnl > 0);
  const losses = realized.filter((r) => r.pnl < 0);
  const sumWin = wins.reduce((a, r) => a + r.pnl, 0);
  const sumLoss = losses.reduce((a, r) => a + r.pnl, 0);
  const maxSingleLoss = losses.reduce((m, r) => Math.min(m, r.pnl), 0);

  return {
    totalTrades: base.totalTrades,
    buyCount: base.buyCount,
    sellCount: base.sellCount,
    planTradeCount: base.planTradeCount,
    executionPlanRate:
      base.totalTrades > 0 ? base.planTradeCount / base.totalTrades : 0,
    totalFee: base.totalFee,
    totalTax: base.totalTax,
    realizedTradeCount: realized.length,
    winCount: wins.length,
    winRate: realized.length > 0 ? wins.length / realized.length : 0,
    avgProfit: wins.length > 0 ? sumWin / wins.length : 0,
    avgLoss: losses.length > 0 ? sumLoss / losses.length : 0,
    maxSingleLoss,
    realizedPnl: sumWin + sumLoss,
  };
}
