/** 简单移动平均 (MA), 纯函数, 不引入未来数据 */
export function ma(values: number[], period: number): Array<number | null> {
  return values.map((_, index) => {
    if (index + 1 < period) return null;
    const slice = values.slice(index + 1 - period, index + 1);
    const sum = slice.reduce((acc, item) => acc + item, 0);
    return sum / period;
  });
}
