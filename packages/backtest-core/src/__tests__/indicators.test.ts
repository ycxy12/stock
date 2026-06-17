import { describe, expect, it } from "vitest";
import { ma } from "../indicators/ma.js";
import { ema } from "../indicators/ema.js";
import { macd } from "../indicators/macd.js";

describe("ma", () => {
  it("computes moving average correctly", () => {
    expect(ma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });

  it("returns nulls when not enough data", () => {
    expect(ma([1, 2], 3)).toEqual([null, null]);
  });
});

describe("ema", () => {
  it("seeds with sma and stays within data range", () => {
    const result = ema([1, 2, 3, 4, 5], 3);
    expect(result[0]).toBeNull();
    expect(result[1]).toBeNull();
    expect(result[2]).toBeCloseTo(2, 5); // sma seed (1+2+3)/3
    expect(result[3]).toBeCloseTo(3, 5);
  });
});

describe("macd", () => {
  it("produces dif/dea/macd aligned to input length", () => {
    const closes = Array.from({ length: 40 }, (_, i) => 10 + i * 0.5);
    const result = macd(closes);
    expect(result).toHaveLength(40);
    const last = result[result.length - 1];
    expect(last.dif).not.toBeNull();
    expect(last.dea).not.toBeNull();
    expect(last.macd).not.toBeNull();
  });
});
