import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  createTradePlan,
  createTradePlanSchema,
  deleteTradePlan,
  getTradePlan,
  listTradePlans,
  updatePlanStatusSchema,
  updateTradePlan,
  updateTradePlanSchema,
  updateTradePlanStatus,
} from "./service.js";

export async function registerTradePlanRoutes(app: FastifyInstance) {
  app.get("/page", async (req) => {
    return ok(listTradePlans(req.query as Record<string, unknown>));
  });

  app.get("/:id", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getTradePlan(Number(id)));
  });

  app.post("/", async (req) => {
    const body = createTradePlanSchema.parse(req.body);
    return ok(createTradePlan(body), "创建成功");
  });

  app.put("/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateTradePlanSchema.parse(req.body);
    return ok(updateTradePlan(Number(id), body), "更新成功");
  });

  app.put("/:id/status", async (req) => {
    const { id } = req.params as { id: string };
    const body = updatePlanStatusSchema.parse(req.body);
    return ok(updateTradePlanStatus(Number(id), body.status), "状态已更新");
  });

  app.delete("/:id", async (req) => {
    const { id } = req.params as { id: string };
    deleteTradePlan(Number(id));
    return ok(null, "删除成功");
  });
}
