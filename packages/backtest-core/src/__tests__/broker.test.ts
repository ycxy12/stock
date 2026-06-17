import { describe, expect, it } from "vitest";
import { Broker } from "../broker/broker.js";
import { buyFee, sellFee, commission } from "../broker/fees.js";
import { isLimitDown, isLimitUp } from "../broker/limit.js";
import { defaultBacktestConfig, type Bar, type BacktestConfig } from "../types.js";

function cfg(overrides: Partial<BacktestConfig> = {}): BacktestConfig {
  return { ...defaultBacktestConfig, symbols: ["X"], initialCash: 100000, ...overrides };
}

function bar(close: number, prevClose?: number): Bar {
  return {
    symbol: "X",
    tradeDate: "2026-01-01",
    open: close,
    high: close,
    low: close,
    close,
    volume: 1_000_000,
    amount: close * 1_000_000,
    prevClose,
  };
}

describe("fees", () => {
  it("applies minimum commission", () => {
    const c = cfg();
    expect(commission(1000, c)).toBe(c.minCommission);
  });
  it("buy fee = commission + transfer fee", () => {
    const c = cfg();
    const amount = 100000;
    expect(buyFee(amount, c)).toBeCloseTo(
      Math.max(amount * c.commissionRate, c.minCommission) +
        amount * c.transferFeeRate,
      6,
    );
  });
  it("sell fee adds stamp duty", () => {
    const c = cfg();
    const amount = 100000;
    expect(sellFee(amount, c)).toBeGreaterThan(buyFee(amount, c));
  });
});

describe("limit up/down", () => {
  it("detects main board limit up at +10%", () => {
    expect(isLimitUp(11, 10)).toBe(true);
    expect(isLimitUp(10.9, 10)).toBe(false);
  });
  it("detects limit down at -10%", () => {
    expect(isLimitDown(9, 10)).toBe(true);
    expect(isLimitDown(9.1, 10)).toBe(false);
  });
});

describe("Broker lot size", () => {
  it("rounds buy down to 100 share multiples", () => {
    const c = cfg({ slippageRate: 0 });
    const b = new Broker(c);
    b.updateMarket("2026-01-01", new Map([["X", bar(10)]]));
    const res = b.buy("X", 250);
    expect(res.ok).toBe(true);
    expect(res.trade?.shares).toBe(200);
  });

  it("rejects buy below one lot", () => {
    const c = cfg({ slippageRate: 0 });
    const b = new Broker(c);
    b.updateMarket("2026-01-01", new Map([["X", bar(10)]]));
    expect(b.buy("X", 50).ok).toBe(false);
  });
});

describe("Broker T+1", () => {
  it("forbids selling shares bought the same day", () => {
    const c = cfg({ slippageRate: 0 });
    const b = new Broker(c);
    b.updateMarket("2026-01-01", new Map([["X", bar(10)]]));
    b.buy("X", 1000);
    const pos = b.getPosition("X")!;
    expect(pos.frozenShares).toBe(1000);
    expect(pos.availableShares).toBe(0);
    expect(b.sell("X", 1000).ok).toBe(false);

    // 次日结算后可卖
    b.settle();
    const pos2 = b.getPosition("X")!;
    expect(pos2.availableShares).toBe(1000);
    b.updateMarket("2026-01-02", new Map([["X", bar(11, 10.5)]]));
    expect(b.sell("X", 1000).ok).toBe(true);
  });
});

describe("Broker limit rules", () => {
  it("blocks buy on limit up", () => {
    const c = cfg({ slippageRate: 0 });
    const b = new Broker(c);
    b.updateMarket("2026-01-01", new Map([["X", bar(11, 10)]]));
    expect(b.buy("X", 100).ok).toBe(false);
  });
  it("blocks sell on limit down", () => {
    const c = cfg({ slippageRate: 0 });
    const b = new Broker(c);
    b.updateMarket("2026-01-01", new Map([["X", bar(10)]]));
    b.buy("X", 1000);
    b.settle();
    b.updateMarket("2026-01-02", new Map([["X", bar(9, 10)]]));
    expect(b.sell("X", 1000).ok).toBe(false);
  });
});
