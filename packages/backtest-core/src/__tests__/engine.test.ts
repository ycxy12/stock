import { describe, expect, it } from "vitest";
import { runBacktest } from "../engine/engine.js";
import { MaCrossStrategy } from "../strategy/ma-cross.js";
import { analyze, maxDrawdown } from "../analytics/performance.js";
import { defaultBacktestConfig, type Bar, type EquityPoint } from "../types.js";
import type { Strategy, StrategyContext } from "../strategy/types.js";

function makeBars(symbol: string, closes: number[]): Bar[] {
  return closes.map((close, i) => ({
    symbol,
    tradeDate: `2026-01-${String(i + 1).padStart(2, "0")}`,
    open: close,
    high: close,
    low: close,
    close,
    volume: 1_000_000,
    amount: close * 1_000_000,
  }));
}

describe("maxDrawdown", () => {
  it("computes peak-to-trough drawdown", () => {
    const curve: EquityPoint[] = [
      { tradeDate: "1", cash: 0, marketValue: 0, totalAsset: 100, drawdown: 0 },
      { tradeDate: "2", cash: 0, marketValue: 0, totalAsset: 120, drawdown: 0 },
      { tradeDate: "3", cash: 0, marketValue: 0, totalAsset: 60, drawdown: 0 },
      { tradeDate: "4", cash: 0, marketValue: 0, totalAsset: 90, drawdown: 0 },
    ];
    expect(maxDrawdown(curve)).toBeCloseTo(0.5, 5); // 120 -> 60
  });
});

describe("history no-lookahead", () => {
  it("never returns future bars", () => {
    const seen: Array<{ date: string; lastHistDate: string }> = [];
    const probe: Strategy = {
      name: "probe",
      version: "1",
      onBar(bar: Bar, ctx: StrategyContext) {
        const hist = ctx.history(bar.symbol, 100);
        const lastHistDate = hist[hist.length - 1].tradeDate;
        seen.push({ date: bar.tradeDate, lastHistDate });
        // 历史的最后一根永远是当前 bar, 且不含任何之后的日期
        expect(lastHistDate).toBe(bar.tradeDate);
        for (const h of hist) {
          expect(h.tradeDate <= bar.tradeDate).toBe(true);
        }
      },
    };
    const config = {
      ...defaultBacktestConfig,
      symbols: ["X"],
      startDate: "20260101",
      endDate: "20260131",
    };
    const bars = new Map([["X", makeBars("X", [1, 2, 3, 4, 5])]]);
    runBacktest(probe, config, bars);
    expect(seen).toHaveLength(5);
  });
});

describe("MaCrossStrategy backtest", () => {
  it("buys on golden cross and produces trades + equity curve", () => {
    // 每日涨跌幅 <10% 避免被涨跌停拦截; 先缓跌(短均线在下), 再缓涨制造金叉
    const closes: number[] = [];
    let price = 30;
    for (let i = 0; i < 15; i++) {
      closes.push(Number(price.toFixed(2)));
      price *= 0.97;
    }
    for (let i = 0; i < 20; i++) {
      price *= 1.03;
      closes.push(Number(price.toFixed(2)));
    }
    const config = {
      ...defaultBacktestConfig,
      symbols: ["X"],
      startDate: "20260101",
      endDate: "20260331",
      initialCash: 100000,
    };
    const bars = new Map([["X", makeBars("X", closes)]]);
    const result = runBacktest(
      new MaCrossStrategy(3, 5, 1000),
      config,
      bars,
    );
    expect(result.equityCurve.length).toBe(closes.length);
    const buys = result.trades.filter((t) => t.direction === "buy");
    expect(buys.length).toBeGreaterThanOrEqual(1);

    const report = analyze(
      result.equityCurve,
      result.trades,
      config.initialCash,
    );
    expect(report.tradeCount).toBe(result.trades.length);
    expect(report.maxDrawdown).toBeGreaterThanOrEqual(0);
  });
});
