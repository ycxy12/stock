import { getDb } from "../db/index.js";

export interface RealizedTrade {
  symbol: string;
  name: string;
  tradeDate: string;
  shares: number;
  pnl: number;
  isPlanTrade: boolean;
}

interface Lot {
  shares: number;
  costTotal: number;
}

/**
 * 按交易记录顺序回放, 以移动加权成本法计算每笔卖出的已实现盈亏。
 * 买入成本基数 = 成交额 + 手续费; 卖出已实现盈亏 = 卖出净额 - 占用成本。
 */
export function computeRealizedTrades(): RealizedTrade[] {
  const db = getDb();
  const records = db
    .prepare(
      `SELECT symbol, name, direction, trade_date AS tradeDate, shares,
              amount, fee, tax, is_plan_trade AS isPlanTrade
       FROM trade_record ORDER BY trade_date ASC, id ASC`,
    )
    .all() as Array<{
    symbol: string;
    name: string;
    direction: string;
    tradeDate: string;
    shares: number;
    amount: number;
    fee: number | null;
    tax: number | null;
    isPlanTrade: number;
  }>;

  const lots = new Map<string, Lot>();
  const results: RealizedTrade[] = [];

  for (const r of records) {
    const fee = r.fee ?? 0;
    const tax = r.tax ?? 0;
    const lot = lots.get(r.symbol) ?? { shares: 0, costTotal: 0 };
    if (r.direction === "buy") {
      lot.shares += r.shares;
      lot.costTotal += r.amount + fee;
    } else {
      const unitCost = lot.shares > 0 ? lot.costTotal / lot.shares : 0;
      const usedCost = unitCost * r.shares;
      const netIncome = r.amount - fee - tax;
      const pnl = netIncome - usedCost;
      lot.shares -= r.shares;
      lot.costTotal -= usedCost;
      if (lot.shares <= 0) {
        lot.shares = 0;
        lot.costTotal = 0;
      }
      results.push({
        symbol: r.symbol,
        name: r.name,
        tradeDate: r.tradeDate,
        shares: r.shares,
        pnl,
        isPlanTrade: r.isPlanTrade === 1,
      });
    }
    lots.set(r.symbol, lot);
  }

  return results;
}
