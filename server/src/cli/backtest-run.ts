import { initSchema } from "../db/index.js";
import { parseArgs } from "./args.js";
import { createAndRunBacktest } from "../modules/backtest/service.js";

function main() {
  initSchema();
  const args = parseArgs(process.argv.slice(2));
  const strategy = args.strategy ?? "ma-cross";
  const symbol = args.symbol;
  if (!symbol) {
    console.error(
      "用法: pnpm backtest:run --strategy ma-cross --symbol 002812 --start 20200101 --end 20260617 --cash 100000",
    );
    process.exit(1);
  }
  const symbols = symbol.split(",");
  const startDate = args.start ?? "20200101";
  const endDate =
    args.end ?? new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const initialCash = args.cash ? Number(args.cash) : 100000;

  const params: Record<string, number> = {};
  if (args.short) params.shortPeriod = Number(args.short);
  if (args.long) params.longPeriod = Number(args.long);
  if (args.shares) params.buyShares = Number(args.shares);

  console.log(
    `运行回测 [${strategy}] ${symbols.join(",")} ${startDate}~${endDate} 初始资金 ${initialCash} ...`,
  );

  const out = createAndRunBacktest({
    name: args.name ?? `${strategy}-${symbols.join("_")}-${Date.now()}`,
    strategy,
    symbols,
    startDate,
    endDate,
    initialCash,
    params,
  });

  const p = out.performance;
  console.log(`\n任务 #${out.taskId} 完成`);
  console.log(`成交笔数: ${out.tradeCount}, 资金曲线点: ${out.equityPoints}`);
  console.log(`总收益率: ${(p.totalReturn * 100).toFixed(2)}%`);
  console.log(`年化收益率: ${(p.annualizedReturn * 100).toFixed(2)}%`);
  console.log(`最大回撤: ${(p.maxDrawdown * 100).toFixed(2)}%`);
  console.log(`夏普比率: ${p.sharpe.toFixed(2)}`);
  console.log(`胜率: ${(p.winRate * 100).toFixed(2)}%`);
  console.log(`盈亏比: ${p.profitFactor.toFixed(2)}`);
  console.log(`\n查看完整报告: pnpm backtest:report --taskId ${out.taskId}`);
}

main();
