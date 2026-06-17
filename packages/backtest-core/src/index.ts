export * from "./types.js";
export { ma } from "./indicators/ma.js";
export { ema } from "./indicators/ema.js";
export { macd, type MacdPoint } from "./indicators/macd.js";
export { rsi } from "./indicators/rsi.js";
export { boll, type BollPoint } from "./indicators/boll.js";
export type { Strategy, StrategyContext } from "./strategy/types.js";
export { MaCrossStrategy } from "./strategy/ma-cross.js";
export {
  commission,
  transferFee,
  stampDuty,
  buyFee,
  sellFee,
} from "./broker/fees.js";
export { isLimitUp, isLimitDown, limitPct } from "./broker/limit.js";
export { Broker, type OrderResult } from "./broker/broker.js";
export { runBacktest, type BacktestResult } from "./engine/engine.js";
export {
  analyze,
  maxDrawdown,
  annualizedReturn,
  sharpeRatio,
  type PerformanceReport,
} from "./analytics/performance.js";
