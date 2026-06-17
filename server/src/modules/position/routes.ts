import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  getPositionBySymbol,
  listPositions,
  recalculatePositions,
  updateLatestPrice,
  updateLatestPriceSchema,
} from "./service.js";

export async function registerPositionRoutes(app: FastifyInstance) {
  app.get("/", async () => ok(listPositions()));

  app.put("/recalculate", async () => {
    return ok(recalculatePositions(), "持仓已重算");
  });

  app.get("/:symbol", async (req) => {
    const { symbol } = req.params as { symbol: string };
    return ok(getPositionBySymbol(symbol));
  });

  app.put("/:symbol/price", async (req) => {
    const { symbol } = req.params as { symbol: string };
    const body = updateLatestPriceSchema.parse(req.body);
    return ok(updateLatestPrice(symbol, body.latestPrice), "最新价已更新");
  });
}
