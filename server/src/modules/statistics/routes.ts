import type { FastifyInstance } from "fastify";
import { ok } from "../../common/response.js";
import {
  dashboardStats,
  equityCurve,
  monthlyPnl,
  pnlDistribution,
} from "./service.js";

export async function registerStatisticsRoutes(app: FastifyInstance) {
  app.get("/dashboard", async () => ok(dashboardStats()));
  app.get("/monthly-pnl", async () => ok(monthlyPnl()));
  app.get("/equity-curve", async () => ok(equityCurve()));
  app.get("/pnl-distribution", async () => ok(pnlDistribution()));
}
