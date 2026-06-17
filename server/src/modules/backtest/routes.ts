import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok } from "../../common/response.js";
import {
  createAndRunBacktest,
  deleteTask,
  getTask,
  getTaskEquity,
  getTaskTrades,
  listTasks,
} from "./service.js";

const createSchema = z.object({
  name: z.string().min(1, "任务名称必填"),
  strategy: z.string().min(1, "策略必填"),
  symbols: z.array(z.string().min(1)).min(1, "至少选择一只股票"),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  initialCash: z.number().positive().optional(),
  params: z.record(z.number()).optional(),
  config: z.record(z.any()).optional(),
});

export async function registerBacktestRoutes(app: FastifyInstance) {
  app.get("/page", async (req) => {
    return ok(listTasks(req.query as Record<string, unknown>));
  });

  app.post("/run", async (req) => {
    const body = createSchema.parse(req.body);
    return ok(createAndRunBacktest(body), "回测完成");
  });

  app.get("/:id", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getTask(Number(id)));
  });

  app.get("/:id/trades", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getTaskTrades(Number(id)));
  });

  app.get("/:id/equity", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getTaskEquity(Number(id)));
  });

  app.delete("/:id", async (req) => {
    const { id } = req.params as { id: string };
    deleteTask(Number(id));
    return ok(null, "删除成功");
  });
}
