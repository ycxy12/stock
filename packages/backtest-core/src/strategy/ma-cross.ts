import { ma } from "../indicators/ma.js";
import type { Bar } from "../types.js";
import type { Strategy, StrategyContext } from "./types.js";

/** 双均线策略: 金叉买入, 死叉清仓 */
export class MaCrossStrategy implements Strategy {
  name = "MA 双均线策略";
  version = "1.0.0";

  constructor(
    private shortPeriod = 5,
    private longPeriod = 20,
    private buyShares = 1000,
  ) {}

  onBar(bar: Bar, ctx: StrategyContext) {
    const history = ctx.history(bar.symbol, this.longPeriod + 2);
    if (history.length < this.longPeriod + 2) return;

    const closes = history.map((item) => item.close);
    const shortMa = ma(closes, this.shortPeriod);
    const longMa = ma(closes, this.longPeriod);

    const prevShort = shortMa[shortMa.length - 2];
    const prevLong = longMa[longMa.length - 2];
    const currShort = shortMa[shortMa.length - 1];
    const currLong = longMa[longMa.length - 1];

    if (
      prevShort == null ||
      prevLong == null ||
      currShort == null ||
      currLong == null
    ) {
      return;
    }

    const position = ctx.position(bar.symbol);
    const goldenCross = prevShort <= prevLong && currShort > currLong;
    const deadCross = prevShort >= prevLong && currShort < currLong;

    if (goldenCross && !position) {
      ctx.buy(bar.symbol, this.buyShares, "金叉买入");
    }

    if (deadCross && position && position.availableShares > 0) {
      ctx.sell(bar.symbol, position.availableShares, "死叉卖出");
    }
  }
}
