import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  createReview,
  createReviewSchema,
  deleteReview,
  getReview,
  listReviews,
  tagStatistics,
  updateReview,
  updateReviewSchema,
} from "./service.js";

export async function registerReviewRoutes(app: FastifyInstance) {
  app.get("/page", async (req) => {
    return ok(listReviews(req.query as Record<string, unknown>));
  });

  app.get("/tags/statistics", async () => ok(tagStatistics()));

  app.get("/:id", async (req) => {
    const { id } = req.params as { id: string };
    return ok(getReview(Number(id)));
  });

  app.post("/", async (req) => {
    const body = createReviewSchema.parse(req.body);
    return ok(createReview(body), "创建成功");
  });

  app.put("/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateReviewSchema.parse(req.body);
    return ok(updateReview(Number(id), body), "更新成功");
  });

  app.delete("/:id", async (req) => {
    const { id } = req.params as { id: string };
    deleteReview(Number(id));
    return ok(null, "删除成功");
  });
}
