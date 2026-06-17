import type { Bar, BacktestConfig, BacktestTrade, Position } from "../types.js";
import { buyFee, sellFee } from "./fees.js";
import { isLimitDown, isLimitUp } from "./limit.js";

export interface OrderResult {
  ok: boolean;
  reason?: string;
  trade?: BacktestTrade;
}

/**
 * A 股撮合 Broker: 处理 T+1、整手、涨跌停、手续费、滑点、成交量约束。
 */
export class Broker {
  cash: number;
  readonly positions = new Map<string, Position>();
  readonly trades: BacktestTrade[] = [];
  private currentBars = new Map<string, Bar>();
  private currentDate = "";

  constructor(private readonly config: BacktestConfig) {
    this.cash = config.initialCash;
  }

  updateMarket(date: string, bars: Map<string, Bar>): void {
    this.currentDate = date;
    this.currentBars = bars;
  }

  getPosition(symbol: string): Position | null {
    return this.positions.get(symbol) ?? null;
  }

  /** 收盘结算: 冻结股转为可用 (T+1) */
  settle(): void {
    for (const pos of this.positions.values()) {
      pos.availableShares += pos.frozenShares;
      pos.frozenShares = 0;
    }
  }

  buy(symbol: string, requestShares: number, reason?: string): OrderResult {
    const bar = this.currentBars.get(symbol);
    if (!bar) return { ok: false, reason: "无当日行情" };

    if (
      bar.prevClose != null &&
      isLimitUp(bar.close, bar.prevClose, this.config.limitRule)
    ) {
      return { ok: false, reason: "涨停, 不可买入" };
    }

    const lot = this.config.lotSize;
    let shares = Math.floor(requestShares / lot) * lot;
    if (shares <= 0) return { ok: false, reason: "买入数量不足一手" };

    const price = bar.close * (1 + this.config.slippageRate);

    // 资金约束: 逐步缩减到可负担的整手
    while (shares > 0) {
      const amount = price * shares;
      const fee = buyFee(amount, this.config);
      if (amount + fee <= this.cash + 1e-6) break;
      shares -= lot;
    }
    if (shares <= 0) return { ok: false, reason: "现金不足" };

    // 成交量约束
    if (this.config.enforceVolumeLimit) {
      const maxByVolume = bar.volume * 0.1;
      const maxByAmount = bar.amount * 0.05;
      if (shares > maxByVolume) shares = Math.floor(maxByVolume / lot) * lot;
      while (shares > 0 && price * shares > maxByAmount) shares -= lot;
      if (shares <= 0) return { ok: false, reason: "超出成交量约束" };
    }

    const amount = price * shares;
    const fee = buyFee(amount, this.config);
    this.cash -= amount + fee;

    const pos = this.positions.get(symbol) ?? {
      symbol,
      totalShares: 0,
      availableShares: 0,
      frozenShares: 0,
      avgCost: 0,
    };
    const oldCostTotal = pos.avgCost * pos.totalShares;
    pos.totalShares += shares;
    pos.frozenShares += shares;
    pos.avgCost = (oldCostTotal + amount + fee) / pos.totalShares;
    this.positions.set(symbol, pos);

    const trade: BacktestTrade = {
      symbol,
      direction: "buy",
      tradeDate: this.currentDate,
      price,
      shares,
      amount,
      fee,
      reason,
    };
    this.trades.push(trade);
    return { ok: true, trade };
  }

  sell(symbol: string, requestShares: number, reason?: string): OrderResult {
    const bar = this.currentBars.get(symbol);
    if (!bar) return { ok: false, reason: "无当日行情" };

    const pos = this.positions.get(symbol);
    if (!pos || pos.availableShares <= 0) {
      return { ok: false, reason: "无可卖持仓 (T+1)" };
    }

    if (
      bar.prevClose != null &&
      isLimitDown(bar.close, bar.prevClose, this.config.limitRule)
    ) {
      return { ok: false, reason: "跌停, 不可卖出" };
    }

    const shares = Math.min(requestShares, pos.availableShares);
    if (shares <= 0) return { ok: false, reason: "卖出数量为0" };

    const price = bar.close * (1 - this.config.slippageRate);
    const amount = price * shares;
    const fee = sellFee(amount, this.config);
    this.cash += amount - fee;

    pos.totalShares -= shares;
    pos.availableShares -= shares;
    if (pos.totalShares <= 0) {
      this.positions.delete(symbol);
    }

    const trade: BacktestTrade = {
      symbol,
      direction: "sell",
      tradeDate: this.currentDate,
      price,
      shares,
      amount,
      fee,
      reason,
    };
    this.trades.push(trade);
    return { ok: true, trade };
  }

  /** 按指定收盘价计算持仓总市值 */
  marketValue(closeBySymbol: Map<string, number>): number {
    let value = 0;
    for (const pos of this.positions.values()) {
      const close = closeBySymbol.get(pos.symbol) ?? pos.avgCost;
      value += close * pos.totalShares;
    }
    return value;
  }
}
