import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import { AppError } from "../../common/errors.js";
import { fetchDailyBars, type AdjustType } from "./fetcher.js";
import {
  listSymbols,
  queryDailyBars,
  saveDailyBars,
  tradeMarkers,
} from "./service.js";

function parseAdjust(v: unknown): AdjustType {
  return v === "hfq" || v === "none" ? v : "qfq";
}

export async function registerMarketRoutes(app: FastifyInstance) {
  app.get("/symbols", async () => ok(listSymbols()));

  app.get("/daily/:symbol", async (req) => {
    const { symbol } = req.params as { symbol: string };
    const q = req.query as Record<string, string>;
    const bars = queryDailyBars(
      symbol,
      parseAdjust(q.adjust),
      q.start,
      q.end,
    );
    return ok(bars);
  });

  app.get("/markers/:symbol", async (req) => {
    const { symbol } = req.params as { symbol: string };
    return ok(tradeMarkers(symbol));
  });

  // 主动抓取并入库 (供前端按需触发)
  app.post("/fetch", async (req) => {
    const body = req.body as {
      symbol?: string;
      start?: string;
      end?: string;
      adjust?: string;
    };
    if (!body.symbol) throw new AppError("symbol 必填");
    const adjust = parseAdjust(body.adjust);
    const bars = await fetchDailyBars(
      body.symbol,
      body.start ?? "20200101",
      body.end ?? new Date().toISOString().slice(0, 10).replace(/-/g, ""),
      adjust,
    );
    const count = saveDailyBars(bars);
    return ok({ count }, `已入库 ${count} 条 ${body.symbol} 日K`);
  });
}
