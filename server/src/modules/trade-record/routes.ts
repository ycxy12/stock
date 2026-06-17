import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  createTradeRecord,
  createTradeRecordSchema,
  deleteTradeRecord,
  getTradeRecord,
  listTradeRecords,
  tradeStatistics,
  updateTradeRecord,
  updateTradeRecordSchema,
} from "./service.js";

export async function registerTradeRecordRoutes(app: FastifyInstance) {
  app.get("/page", async (req) => {
    return ok(listTradeRecords(req.query as Record<string, unknown>));
  });

  app.get("/statistics", async () => ok(tradeStatistics()));

  app.get("/:id", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getTradeRecord(Number(id)));
  });

  app.post("/", async (req) => {
    const body = createTradeRecordSchema.parse(req.body);
    return ok(createTradeRecord(body), "创建成功");
  });

  app.put("/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateTradeRecordSchema.parse(req.body);
    return ok(updateTradeRecord(Number(id), body), "更新成功");
  });

  app.delete("/:id", async (req) => {
    const { id } = req.params as { id: string };
    deleteTradeRecord(Number(id));
    return ok(null, "删除成功");
  });
}
