import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  createWatchlist,
  createWatchlistSchema,
  deleteWatchlist,
  getWatchlist,
  listWatchlist,
  updateStatusSchema,
  updateWatchlist,
  updateWatchlistSchema,
  updateWatchlistStatus,
} from "./service.js";

export async function registerWatchlistRoutes(app: FastifyInstance) {
  app.get("/page", async (req) => {
    return ok(listWatchlist(req.query as Record<string, unknown>));
  });

  app.get("/:id", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getWatchlist(Number(id)));
  });

  app.post("/", async (req) => {
    const body = createWatchlistSchema.parse(req.body);
    return ok(createWatchlist(body), "创建成功");
  });

  app.put("/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateWatchlistSchema.parse(req.body);
    return ok(updateWatchlist(Number(id), body), "更新成功");
  });

  app.put("/:id/status", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateStatusSchema.parse(req.body);
    return ok(updateWatchlistStatus(Number(id), body.status), "状态已更新");
  });

  app.delete("/:id", async (req) => {
    const { id } = req.params as { id: string };
    deleteWatchlist(Number(id));
    return ok(null, "删除成功");
  });
}
