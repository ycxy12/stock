import { Broker } from "../broker/broker.js";
import type { Strategy, StrategyContext } from "../strategy/types.js";
import type {
  Bar,
  BacktestConfig,
  BacktestTrade,
  EquityPoint,
} from "../types.js";

export interface BacktestResult {
  config: BacktestConfig;
  trades: BacktestTrade[];
  equityCurve: EquityPoint[];
  finalAsset: number;
}

function inRange(date: string, start: string, end: string): boolean {
  // 统一去掉分隔符比较, 支持 20200101 或 2020-01-01
  const norm = (d: string) => d.replace(/-/g, "");
  const n = norm(date);
  return n >= norm(start) && n <= norm(end);
}

/**
 * 事件驱动回测引擎: 按交易日逐 bar 回放。
 * @param barsBySymbol 每只股票的日线 (按日期升序)
 */
export function runBacktest(
  strategy: Strategy,
  config: BacktestConfig,
  barsBySymbol: Map<string, Bar[]>,
): BacktestResult {
  // 过滤日期区间并填充 prevClose
  const prepared = new Map<string, Bar[]>();
  for (const symbol of config.symbols) {
    const all = (barsBySymbol.get(symbol) ?? [])
      .slice()
      .sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));
    const withPrev: Bar[] = [];
    for (let i = 0; i < all.length; i++) {
      const bar = { ...all[i], prevClose: i > 0 ? all[i - 1].close : undefined };
      withPrev.push(bar);
    }
    prepared.set(
      symbol,
      withPrev.filter((b) => inRange(b.tradeDate, config.startDate, config.endDate)),
    );
  }

  // 全部交易日 (并集, 升序)
  const dateSet = new Set<string>();
  for (const bars of prepared.values()) {
    for (const bar of bars) dateSet.add(bar.tradeDate);
  }
  const dates = [...dateSet].sort((a, b) => a.localeCompare(b));

  // 每只股票 date->index 映射
  const indexByDate = new Map<string, Map<string, number>>();
  for (const [symbol, bars] of prepared) {
    const m = new Map<string, number>();
    bars.forEach((bar, i) => m.set(bar.tradeDate, i));
    indexByDate.set(symbol, m);
  }

  const broker = new Broker(config);
  const currentIndex = new Map<string, number>();
  let currentDate = "";

  const ctx: StrategyContext = {
    get cash() {
      return broker.cash;
    },
    get currentDate() {
      return currentDate;
    },
    buy(symbol, shares, reason) {
      broker.buy(symbol, shares, reason);
    },
    sell(symbol, shares, reason) {
      broker.sell(symbol, shares, reason);
    },
    position(symbol) {
      return broker.getPosition(symbol);
    },
    history(symbol, n) {
      const bars = prepared.get(symbol) ?? [];
      const idx = currentIndex.get(symbol);
      if (idx === undefined) return [];
      const start = Math.max(0, idx - n + 1);
      return bars.slice(start, idx + 1);
    },
  };

  strategy.onInit?.(ctx);

  const equityCurve: EquityPoint[] = [];
  let peak = config.initialCash;

  for (const date of dates) {
    currentDate = date;

    // 当日各股票 bar
    const todayBars = new Map<string, Bar>();
    const closeBySymbol = new Map<string, number>();
    for (const [symbol, bars] of prepared) {
      const idx = indexByDate.get(symbol)!.get(date);
      if (idx !== undefined) {
        currentIndex.set(symbol, idx);
        todayBars.set(symbol, bars[idx]);
        closeBySymbol.set(symbol, bars[idx].close);
      }
    }
    broker.updateMarket(date, todayBars);

    for (const symbol of config.symbols) {
      const bar = todayBars.get(symbol);
      if (bar) strategy.onBar(bar, ctx);
    }

    const marketValue = broker.marketValue(closeBySymbol);
    const totalAsset = broker.cash + marketValue;
    peak = Math.max(peak, totalAsset);
    const drawdown = peak > 0 ? (totalAsset - peak) / peak : 0;
    equityCurve.push({
      tradeDate: date,
      cash: broker.cash,
      marketValue,
      totalAsset,
      drawdown,
    });

    broker.settle();
  }

  strategy.onFinish?.(ctx);

  const finalAsset =
    equityCurve.length > 0
      ? equityCurve[equityCurve.length - 1].totalAsset
      : config.initialCash;

  return { config, trades: broker.trades, equityCurve, finalAsset };
}
