/** 指数移动平均 (EMA) */
export function ema(values: number[], period: number): Array<number | null> {
  const k = 2 / (period + 1);
  const result: Array<number | null> = [];
  let prev: number | null = null;
  values.forEach((value, index) => {
    if (index + 1 < period) {
      result.push(null);
      return;
    }
    if (prev === null) {
      // 用前 period 个值的 SMA 作为种子
      const seed =
        values.slice(index + 1 - period, index + 1).reduce((a, b) => a + b, 0) /
        period;
      prev = seed;
      result.push(seed);
      return;
    }
    prev = value * k + prev * (1 - k);
    result.push(prev);
  });
  return result;
}
