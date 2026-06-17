import { buildApp } from "../main.js";

async function main() {
  const app = await buildApp();

  const log = (label: string, res: { statusCode: number; body: string }) => {
    console.log(`\n[${label}] ${res.statusCode}`);
    console.log(res.body);
  };

  // 创建股票池
  log(
    "create watchlist",
    await app.inject({
      method: "POST",
      url: "/api/watchlist",
      payload: { symbol: "002812", name: "恩捷股份", industry: "锂电" },
    }),
  );

  // 创建交易计划
  log(
    "create plan",
    await app.inject({
      method: "POST",
      url: "/api/trade-plans",
      payload: {
        symbol: "002812",
        name: "恩捷股份",
        planType: "breakout",
        buyReason: "平台突破",
        stopLossPrice: 40,
        targetPrice1: 60,
        planPositionRatio: 0.2,
      },
    }),
  );

  // 买入
  log(
    "buy",
    await app.inject({
      method: "POST",
      url: "/api/trade-records",
      payload: {
        symbol: "002812",
        name: "恩捷股份",
        direction: "buy",
        tradeDate: "2026-01-05",
        price: 50,
        shares: 1000,
        fee: 5,
        isPlanTrade: true,
      },
    }),
  );

  // 卖出
  log(
    "sell",
    await app.inject({
      method: "POST",
      url: "/api/trade-records",
      payload: {
        symbol: "002812",
        name: "恩捷股份",
        direction: "sell",
        tradeDate: "2026-01-20",
        price: 58,
        shares: 1000,
        fee: 5,
        tax: 29,
        isPlanTrade: true,
      },
    }),
  );

  log("positions", await app.inject({ method: "GET", url: "/api/positions" }));
  log(
    "trade statistics",
    await app.inject({ method: "GET", url: "/api/trade-records/statistics" }),
  );
  log(
    "dashboard",
    await app.inject({ method: "GET", url: "/api/statistics/dashboard" }),
  );

  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
