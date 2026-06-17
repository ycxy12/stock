import { ma } from "./ma.js";

export interface BollPoint {
  mid: number | null;
  upper: number | null;
  lower: number | null;
}

/** 布林带 (BOLL): 中轨 = MA(n), 上下轨 = 中轨 ± k * 标准差 */
export function boll(values: number[], period = 20, k = 2): BollPoint[] {
  const mid = ma(values, period);
  return values.map((_, index) => {
    const m = mid[index];
    if (m == null) return { mid: null, upper: null, lower: null };
    const slice = values.slice(index + 1 - period, index + 1);
    const variance =
      slice.reduce((acc, v) => acc + (v - m) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    return { mid: m, upper: m + k * std, lower: m - k * std };
  });
}
