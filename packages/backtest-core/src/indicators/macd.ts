import { ema } from "./ema.js";

export interface MacdPoint {
  dif: number | null;
  dea: number | null;
  macd: number | null;
}

/** MACD: DIF = EMA(fast) - EMA(slow); DEA = EMA(DIF, signal); MACD = 2*(DIF-DEA) */
export function macd(
  values: number[],
  fast = 12,
  slow = 26,
  signal = 9,
): MacdPoint[] {
  const emaFast = ema(values, fast);
  const emaSlow = ema(values, slow);
  const dif: Array<number | null> = values.map((_, i) => {
    const f = emaFast[i];
    const s = emaSlow[i];
    return f != null && s != null ? f - s : null;
  });

  // 对 dif 中非空部分做 EMA 得到 dea
  const difDefined = dif.map((d) => (d == null ? 0 : d));
  const firstValidIndex = dif.findIndex((d) => d != null);
  const dea: Array<number | null> = values.map(() => null);
  if (firstValidIndex >= 0) {
    const sub = difDefined.slice(firstValidIndex);
    const deaSub = ema(sub, signal);
    deaSub.forEach((v, i) => {
      dea[firstValidIndex + i] = v;
    });
  }

  return values.map((_, i) => {
    const d = dif[i];
    const e = dea[i];
    const m = d != null && e != null ? 2 * (d - e) : null;
    return { dif: d, dea: e, macd: m };
  });
}
