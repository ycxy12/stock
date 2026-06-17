import type { LimitRuleType } from "../types.js";

const LIMIT_PCT: Record<LimitRuleType, number> = {
  main_board: 0.1,
  st: 0.05,
  growth: 0.2,
  star: 0.2,
  bse: 0.3,
};

export function limitPct(rule: LimitRuleType = "main_board"): number {
  return LIMIT_PCT[rule];
}

/** 是否涨停 (close >= prevClose * (1+pct)), 涨停不允许买入 */
export function isLimitUp(
  close: number,
  prevClose: number,
  rule: LimitRuleType = "main_board",
): boolean {
  if (!prevClose) return false;
  const pct = limitPct(rule);
  return close >= prevClose * (1 + pct) - 1e-6;
}

/** 是否跌停 (close <= prevClose * (1-pct)), 跌停不允许卖出 */
export function isLimitDown(
  close: number,
  prevClose: number,
  rule: LimitRuleType = "main_board",
): boolean {
  if (!prevClose) return false;
  const pct = limitPct(rule);
  return close <= prevClose * (1 - pct) + 1e-6;
}
