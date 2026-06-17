import type { Bar, Position } from "../types.js";

export interface StrategyContext {
  cash: number;
  currentDate: string;
  buy(symbol: string, shares: number, reason?: string): void;
  sell(symbol: string, shares: number, reason?: string): void;
  position(symbol: string): Position | null;
  /** 只返回当前 bar 及之前的数据, 严禁返回未来数据 */
  history(symbol: string, n: number): Bar[];
}

export interface Strategy {
  name: string;
  version: string;
  onInit?(ctx: StrategyContext): void;
  onBar(bar: Bar, ctx: StrategyContext): void;
  onFinish?(ctx: StrategyContext): void;
}
