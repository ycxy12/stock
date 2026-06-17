import { initSchema } from "../db/index.js";
import { parseArgs } from "./args.js";
import {
  getTask,
  getTaskEquity,
  getTaskTrades,
} from "../modules/backtest/service.js";

function main() {
  initSchema();
  const args = parseArgs(process.argv.slice(2));
  const taskId = Number(args.taskId);
  if (!taskId) {
    console.error("用法: pnpm backtest:report --taskId 1");
    process.exit(1);
  }

  const task = getTask(taskId);
  console.log(`=== 回测任务 #${task.id}: ${task.name} ===`);
  console.log(`策略: ${task.strategyName} v${task.strategyVersion}`);
  console.log(`标的: ${task.symbols}`);
  console.log(`区间: ${task.startDate} ~ ${task.endDate}`);
  console.log(`初始资金: ${task.initialCash}`);
  console.log(`状态: ${task.status}\n`);

  if (task.resultJson) {
    const p = JSON.parse(task.resultJson);
    console.log("--- 绩效指标 ---");
    console.log(`总收益率: ${(p.totalReturn * 100).toFixed(2)}%`);
    console.log(`年化收益率: ${(p.annualizedReturn * 100).toFixed(2)}%`);
    console.log(`最大回撤: ${(p.maxDrawdown * 100).toFixed(2)}%`);
    console.log(`夏普比率: ${p.sharpe.toFixed(2)}`);
    console.log(`胜率: ${(p.winRate * 100).toFixed(2)}%`);
    console.log(`盈亏比: ${p.profitFactor.toFixed(2)}`);
    console.log(`回合次数: ${p.roundTripCount}`);
    console.log(`平均盈利: ${p.avgProfit.toFixed(2)}`);
    console.log(`平均亏损: ${p.avgLoss.toFixed(2)}`);
    console.log(`最大单笔盈利: ${p.maxSingleProfit.toFixed(2)}`);
    console.log(`最大单笔亏损: ${p.maxSingleLoss.toFixed(2)}`);
    console.log(`平均持仓天数: ${p.holdingDays.toFixed(1)}`);
  }

  const trades = getTaskTrades(taskId) as Array<Record<string, unknown>>;
  console.log(`\n--- 成交明细 (${trades.length} 笔) ---`);
  for (const t of trades) {
    console.log(
      `${t.tradeDate} ${t.direction === "buy" ? "买入" : "卖出"} ${t.symbol} ` +
        `${Number(t.price).toFixed(2)} x ${t.shares} 手续费 ${Number(t.fee).toFixed(2)} ${t.reason ?? ""}`,
    );
  }

  const equity = getTaskEquity(taskId) as Array<Record<string, unknown>>;
  if (equity.length > 0) {
    const last = equity[equity.length - 1];
    console.log(
      `\n期末总资产: ${Number(last.totalAsset).toFixed(2)} (现金 ${Number(last.cash).toFixed(2)} + 持仓市值 ${Number(last.marketValue).toFixed(2)})`,
    );
  }
}

main();
