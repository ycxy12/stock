import { getDb } from "../../db/index.js";
import { computeRealizedTrades } from "../../common/realized.js";
import { listPositions } from "../position/service.js";

export interface DashboardStats {
  totalAsset: number;
  totalPnl: number;
  monthPnl: number;
  positionMarketValue: number;
  availableCash: number;
  tradeCount: number;
  winRate: number;
  avgProfit: number;
  avgLoss: number;
  maxSingleLoss: number;
  executionPlanRate: number;
}

const INITIAL_CASH = Number(process.env.INITIAL_CASH) || 100000;

/**
 * 首页仪表盘聚合指标。
 * 可用现金 = 初始资金 - 累计买入成本(含费) + 累计卖出净额(扣费税)。
 */
export function dashboardStats(): DashboardStats {
  const db = getDb();
  const cash = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN direction='buy' THEN amount + fee ELSE 0 END),0) AS buyCost,
        COALESCE(SUM(CASE WHEN direction='sell' THEN amount - fee - tax ELSE 0 END),0) AS sellNet
       FROM trade_record`,
    )
    .get() as { buyCost: number; sellNet: number };

  const availableCash = INITIAL_CASH - cash.buyCost + cash.sellNet;

  const positions = listPositions();
  const positionMarketValue = positions.reduce(
    (a, p) => a + (p.marketValue ?? p.avgCost * p.totalShares),
    0,
  );

  const totalAsset = availableCash + positionMarketValue;
  const totalPnl = totalAsset - INITIAL_CASH;

  const realized = computeRealizedTrades();
  const month = new Date().toISOString().slice(0, 7);
  const monthRealized = realized.filter((r) =>
    r.tradeDate.slice(0, 7) === month,
  );
  const floatingPnl = positions.reduce((a, p) => a + (p.floatingPnl ?? 0), 0);
  const monthPnl =
    monthRealized.reduce((a, r) => a + r.pnl, 0) + floatingPnl;

  const wins = realized.filter((r) => r.pnl > 0);
  const losses = realized.filter((r) => r.pnl < 0);
  const sumWin = wins.reduce((a, r) => a + r.pnl, 0);
  const sumLoss = losses.reduce((a, r) => a + r.pnl, 0);

  const tradeAgg = db
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN is_plan_trade=1 THEN 1 ELSE 0 END) AS planCount
       FROM trade_record`,
    )
    .get() as { total: number; planCount: number };

  return {
    totalAsset,
    totalPnl,
    monthPnl,
    positionMarketValue,
    availableCash,
    tradeCount: tradeAgg.total,
    winRate: realized.length > 0 ? wins.length / realized.length : 0,
    avgProfit: wins.length > 0 ? sumWin / wins.length : 0,
    avgLoss: losses.length > 0 ? sumLoss / losses.length : 0,
    maxSingleLoss: losses.reduce((m, r) => Math.min(m, r.pnl), 0),
    executionPlanRate:
      tradeAgg.total > 0 ? tradeAgg.planCount / tradeAgg.total : 0,
  };
}

export interface MonthlyPnl {
  month: string;
  pnl: number;
}

/** 按已实现盈亏统计月度收益 */
export function monthlyPnl(): MonthlyPnl[] {
  const realized = computeRealizedTrades();
  const map = new Map<string, number>();
  for (const r of realized) {
    const m = r.tradeDate.slice(0, 7);
    map.set(m, (map.get(m) ?? 0) + r.pnl);
  }
  return [...map.entries()]
    .map(([month, pnl]) => ({ month, pnl }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export interface EquityPoint {
  date: string;
  realizedCumulative: number;
}

/** 已实现盈亏累计曲线 (资金曲线的简化版) */
export function equityCurve(): EquityPoint[] {
  const realized = computeRealizedTrades().sort((a, b) =>
    a.tradeDate.localeCompare(b.tradeDate),
  );
  let cum = 0;
  return realized.map((r) => {
    cum += r.pnl;
    return { date: r.tradeDate, realizedCumulative: cum };
  });
}

export interface PnlDistribution {
  bucket: string;
  count: number;
}

/** 盈亏分布 (按已实现盈亏分桶) */
export function pnlDistribution(): PnlDistribution[] {
  const realized = computeRealizedTrades();
  const buckets: Record<string, number> = {
    "大亏(<-2000)": 0,
    "小亏(-2000~0)": 0,
    "小赚(0~2000)": 0,
    "大赚(>2000)": 0,
  };
  for (const r of realized) {
    if (r.pnl < -2000) buckets["大亏(<-2000)"]++;
    else if (r.pnl < 0) buckets["小亏(-2000~0)"]++;
    else if (r.pnl <= 2000) buckets["小赚(0~2000)"]++;
    else buckets["大赚(>2000)"]++;
  }
  return Object.entries(buckets).map(([bucket, count]) => ({ bucket, count }));
}
