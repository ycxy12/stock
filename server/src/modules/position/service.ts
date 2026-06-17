import { z } from "zod";
import { getDb, nowIso } from "../../db/index.js";
import { NotFoundError } from "../../common/errors.js";

export interface Position {
  id: number;
  symbol: string;
  name: string;
  totalShares: number;
  availableShares: number;
  avgCost: number;
  latestPrice: number | null;
  marketValue: number | null;
  floatingPnl: number | null;
  floatingPnlRatio: number | null;
  updatedAt: string;
}

const COLS = `id, symbol, name, total_shares AS totalShares,
  available_shares AS availableShares, avg_cost AS avgCost,
  latest_price AS latestPrice, market_value AS marketValue,
  floating_pnl AS floatingPnl, floating_pnl_ratio AS floatingPnlRatio,
  updated_at AS updatedAt`;

export const updateLatestPriceSchema = z.object({
  latestPrice: z.number().nonnegative(),
});

export function listPositions(): Position[] {
  const db = getDb();
  return db
    .prepare(`SELECT ${COLS} FROM position ORDER BY symbol`)
    .all() as Position[];
}

export function getPositionBySymbol(symbol: string): Position {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM position WHERE symbol = ?`)
    .get(symbol) as Position | undefined;
  if (!row) throw new NotFoundError("持仓不存在");
  return row;
}

interface Agg {
  name: string;
  shares: number;
  costTotal: number;
}

/**
 * 从全部交易记录全量重算持仓。
 * 买入: 数量增加, 成本 = 成交额 + 手续费; 卖出: 按当前单位成本扣减成本与数量。
 * 最新价沿用已有持仓中手动维护的值。
 */
export function recalculatePositions(): Position[] {
  const db = getDb();
  const prevPrices = new Map<string, number | null>();
  for (const pos of listPositions()) {
    prevPrices.set(pos.symbol, pos.latestPrice);
  }

  const records = db
    .prepare(
      `SELECT symbol, name, direction, shares, amount, fee, tax
       FROM trade_record ORDER BY trade_date ASC, id ASC`,
    )
    .all() as Array<{
    symbol: string;
    name: string;
    direction: string;
    shares: number;
    amount: number;
    fee: number | null;
    tax: number | null;
  }>;

  const agg = new Map<string, Agg>();
  for (const r of records) {
    const cur = agg.get(r.symbol) ?? { name: r.name, shares: 0, costTotal: 0 };
    cur.name = r.name;
    const fee = r.fee ?? 0;
    if (r.direction === "buy") {
      cur.shares += r.shares;
      cur.costTotal += r.amount + fee;
    } else {
      // 卖出: 按单位成本扣减
      const unitCost = cur.shares > 0 ? cur.costTotal / cur.shares : 0;
      cur.shares -= r.shares;
      cur.costTotal -= unitCost * r.shares;
      if (cur.shares <= 0) {
        cur.shares = 0;
        cur.costTotal = 0;
      }
    }
    agg.set(r.symbol, cur);
  }

  const ts = nowIso();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM position").run();
    const insert = db.prepare(
      `INSERT INTO position
       (symbol, name, total_shares, available_shares, avg_cost,
        latest_price, market_value, floating_pnl, floating_pnl_ratio, updated_at)
       VALUES (@symbol, @name, @totalShares, @availableShares, @avgCost,
        @latestPrice, @marketValue, @floatingPnl, @floatingPnlRatio, @ts)`,
    );
    for (const [symbol, a] of agg) {
      if (a.shares <= 0) continue;
      const avgCost = a.costTotal / a.shares;
      const latestPrice = prevPrices.get(symbol) ?? null;
      const marketValue =
        latestPrice != null ? latestPrice * a.shares : null;
      const floatingPnl =
        marketValue != null ? marketValue - a.costTotal : null;
      const floatingPnlRatio =
        floatingPnl != null && a.costTotal > 0
          ? floatingPnl / a.costTotal
          : null;
      insert.run({
        symbol,
        name: a.name,
        totalShares: a.shares,
        availableShares: a.shares,
        avgCost,
        latestPrice,
        marketValue,
        floatingPnl,
        floatingPnlRatio,
        ts,
      });
    }
  });
  tx();
  return listPositions();
}

export function updateLatestPrice(
  symbol: string,
  latestPrice: number,
): Position {
  const db = getDb();
  const pos = getPositionBySymbol(symbol);
  const marketValue = latestPrice * pos.totalShares;
  const costTotal = pos.avgCost * pos.totalShares;
  const floatingPnl = marketValue - costTotal;
  const floatingPnlRatio = costTotal > 0 ? floatingPnl / costTotal : null;
  db.prepare(
    `UPDATE position SET latest_price = ?, market_value = ?,
     floating_pnl = ?, floating_pnl_ratio = ?, updated_at = ? WHERE symbol = ?`,
  ).run(
    latestPrice,
    marketValue,
    floatingPnl,
    floatingPnlRatio,
    nowIso(),
    symbol,
  );
  return getPositionBySymbol(symbol);
}
