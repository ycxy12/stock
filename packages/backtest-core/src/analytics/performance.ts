import type { BacktestTrade, EquityPoint } from "../types.js";

export interface PerformanceReport {
  totalReturn: number;
  annualizedReturn: number;
  maxDrawdown: number;
  sharpe: number;
  winRate: number;
  profitFactor: number;
  tradeCount: number;
  roundTripCount: number;
  avgProfit: number;
  avgLoss: number;
  maxSingleProfit: number;
  maxSingleLoss: number;
  holdingDays: number;
  benchmarkReturn?: number;
  excessReturn?: number;
}

/** 最大回撤 (返回正数比例) */
export function maxDrawdown(equityCurve: EquityPoint[]): number {
  let peak = -Infinity;
  let mdd = 0;
  for (const point of equityCurve) {
    peak = Math.max(peak, point.totalAsset);
    if (peak > 0) {
      const dd = (peak - point.totalAsset) / peak;
      mdd = Math.max(mdd, dd);
    }
  }
  return mdd;
}

/** 年化收益率 (基于自然日) */
export function annualizedReturn(
  totalReturn: number,
  equityCurve: EquityPoint[],
): number {
  if (equityCurve.length < 2) return 0;
  const start = new Date(
    equityCurve[0].tradeDate.replace(
      /(\d{4})-?(\d{2})-?(\d{2})/,
      "$1-$2-$3",
    ),
  ).getTime();
  const end = new Date(
    equityCurve[equityCurve.length - 1].tradeDate.replace(
      /(\d{4})-?(\d{2})-?(\d{2})/,
      "$1-$2-$3",
    ),
  ).getTime();
  const days = (end - start) / (1000 * 60 * 60 * 24);
  if (days <= 0) return 0;
  const years = days / 365;
  return Math.pow(1 + totalReturn, 1 / years) - 1;
}

/** 夏普比率 (基于日收益, 年化, 无风险利率默认0) */
export function sharpeRatio(
  equityCurve: EquityPoint[],
  riskFreeRate = 0,
): number {
  if (equityCurve.length < 2) return 0;
  const returns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].totalAsset;
    const cur = equityCurve[i].totalAsset;
    if (prev > 0) returns.push(cur / prev - 1);
  }
  if (returns.length === 0) return 0;
  const dailyRf = riskFreeRate / 252;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((a, b) => a + (b - mean) ** 2, 0) / returns.length;
  const std = Math.sqrt(variance);
  if (std === 0) return 0;
  return ((mean - dailyRf) / std) * Math.sqrt(252);
}

interface RoundTrip {
  pnl: number;
  buyDate: string;
  sellDate: string;
}

/** 用移动平均成本法将成交配对成已平仓盈亏 */
function roundTrips(trades: BacktestTrade[]): RoundTrip[] {
  const lots = new Map<
    string,
    { shares: number; costTotal: number; firstBuyDate: string }
  >();
  const results: RoundTrip[] = [];
  const sorted = trades
    .slice()
    .sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));

  for (const t of sorted) {
    const lot = lots.get(t.symbol) ?? {
      shares: 0,
      costTotal: 0,
      firstBuyDate: t.tradeDate,
    };
    if (t.direction === "buy") {
      if (lot.shares === 0) lot.firstBuyDate = t.tradeDate;
      lot.shares += t.shares;
      lot.costTotal += t.amount + t.fee;
    } else {
      const unitCost = lot.shares > 0 ? lot.costTotal / lot.shares : 0;
      const usedCost = unitCost * t.shares;
      const pnl = t.amount - t.fee - usedCost;
      lot.shares -= t.shares;
      lot.costTotal -= usedCost;
      results.push({
        pnl,
        buyDate: lot.firstBuyDate,
        sellDate: t.tradeDate,
      });
      if (lot.shares <= 0) {
        lot.shares = 0;
        lot.costTotal = 0;
      }
    }
    lots.set(t.symbol, lot);
  }
  return results;
}

function daysBetween(a: string, b: string): number {
  const parse = (d: string) =>
    new Date(d.replace(/(\d{4})-?(\d{2})-?(\d{2})/, "$1-$2-$3")).getTime();
  return Math.max(0, (parse(b) - parse(a)) / (1000 * 60 * 60 * 24));
}

export function analyze(
  equityCurve: EquityPoint[],
  trades: BacktestTrade[],
  initialCash: number,
  benchmarkReturn?: number,
): PerformanceReport {
  const finalAsset =
    equityCurve.length > 0
      ? equityCurve[equityCurve.length - 1].totalAsset
      : initialCash;
  const totalReturn = initialCash > 0 ? finalAsset / initialCash - 1 : 0;

  const rts = roundTrips(trades);
  const wins = rts.filter((r) => r.pnl > 0);
  const losses = rts.filter((r) => r.pnl < 0);
  const sumWin = wins.reduce((a, r) => a + r.pnl, 0);
  const sumLoss = losses.reduce((a, r) => a + r.pnl, 0);
  const totalHoldingDays = rts.reduce(
    (a, r) => a + daysBetween(r.buyDate, r.sellDate),
    0,
  );

  return {
    totalReturn,
    annualizedReturn: annualizedReturn(totalReturn, equityCurve),
    maxDrawdown: maxDrawdown(equityCurve),
    sharpe: sharpeRatio(equityCurve),
    winRate: rts.length > 0 ? wins.length / rts.length : 0,
    profitFactor:
      sumLoss !== 0 ? Math.abs(sumWin / sumLoss) : sumWin > 0 ? Infinity : 0,
    tradeCount: trades.length,
    roundTripCount: rts.length,
    avgProfit: wins.length > 0 ? sumWin / wins.length : 0,
    avgLoss: losses.length > 0 ? sumLoss / losses.length : 0,
    maxSingleProfit: wins.reduce((m, r) => Math.max(m, r.pnl), 0),
    maxSingleLoss: losses.reduce((m, r) => Math.min(m, r.pnl), 0),
    holdingDays: rts.length > 0 ? totalHoldingDays / rts.length : 0,
    benchmarkReturn,
    excessReturn:
      benchmarkReturn !== undefined ? totalReturn - benchmarkReturn : undefined,
  };
}
