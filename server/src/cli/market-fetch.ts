import { initSchema } from "../db/index.js";
import { parseArgs } from "./args.js";
import { fetchDailyBars, type AdjustType } from "../modules/market-data/fetcher.js";
import { saveDailyBars } from "../modules/market-data/service.js";

async function main() {
  initSchema();
  const args = parseArgs(process.argv.slice(2));
  const symbol = args.symbol;
  if (!symbol) {
    console.error(
      "用法: pnpm market:fetch --symbol 002812 --start 20200101 --end 20260617 --adjust qfq",
    );
    process.exit(1);
  }
  const start = args.start ?? "20200101";
  const end =
    args.end ?? new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const adjust = (args.adjust as AdjustType) ?? "qfq";

  console.log(`抓取 ${symbol} ${start}~${end} (${adjust}) ...`);
  const bars = await fetchDailyBars(symbol, start, end, adjust);
  const count = saveDailyBars(bars);
  console.log(`完成, 入库 ${count} 条日K。`);
  if (count > 0) {
    console.log(
      `区间: ${bars[0].tradeDate} ~ ${bars[bars.length - 1].tradeDate}`,
    );
  }
}

main().catch((e) => {
  console.error("抓取失败:", e.message);
  process.exit(1);
});
