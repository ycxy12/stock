import Fastify from "fastify";
import cors from "@fastify/cors";
import { ZodError } from "zod";
import { AppError } from "./common/errors.js";
import { fail } from "./common/response.js";
import { initSchema } from "./db/index.js";
import { registerWatchlistRoutes } from "./modules/watchlist/routes.js";
import { registerTradePlanRoutes } from "./modules/trade-plan/routes.js";
import { registerTradeRecordRoutes } from "./modules/trade-record/routes.js";
import { registerPositionRoutes } from "./modules/position/routes.js";
import { registerReviewRoutes } from "./modules/review/routes.js";
import { registerStatisticsRoutes } from "./modules/statistics/routes.js";
import { registerMarketRoutes } from "./modules/market-data/routes.js";
import { registerBacktestRoutes } from "./modules/backtest/routes.js";

export async function buildApp() {
  // 启动即确保表结构存在
  initSchema();

  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });

  app.setErrorHandler((error: Error, _req, reply) => {
    if (error instanceof ZodError) {
      const msg = error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join("; ");
      return reply.status(200).send(fail(`参数校验失败: ${msg}`, 400));
    }
    if (error instanceof AppError) {
      return reply.status(200).send(fail(error.message, error.code));
    }
    app.log.error(error);
    return reply.status(200).send(fail(error.message || "服务器内部错误", 500));
  });

  app.get("/api/health", async () => ({ ok: true, ts: Date.now() }));

  await app.register(registerWatchlistRoutes, { prefix: "/api/watchlist" });
  await app.register(registerTradePlanRoutes, { prefix: "/api/trade-plans" });
  await app.register(registerTradeRecordRoutes, { prefix: "/api/trade-records" });
  await app.register(registerPositionRoutes, { prefix: "/api/positions" });
  await app.register(registerReviewRoutes, { prefix: "/api/reviews" });
  await app.register(registerStatisticsRoutes, { prefix: "/api/statistics" });
  await app.register(registerMarketRoutes, { prefix: "/api/market" });
  await app.register(registerBacktestRoutes, { prefix: "/api/backtests" });

  return app;
}

const isMain =
  process.argv[1] &&
  import.meta.url === `file://${process.argv[1]}`;

if (isMain) {
  const port = Number(process.env.PORT) || 3001;
  buildApp()
    .then((app) => app.listen({ port, host: "0.0.0.0" }))
    .then(() => {
      console.log(`server listening on http://localhost:${port}`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
