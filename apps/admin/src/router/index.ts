import { createRouter, createWebHashHistory } from "vue-router";
import MainLayout from "../layouts/MainLayout.vue";

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: "/",
      component: MainLayout,
      redirect: "/dashboard",
      children: [
        {
          path: "dashboard",
          name: "dashboard",
          meta: { title: "首页仪表盘", icon: "Odometer" },
          component: () => import("../views/Dashboard.vue"),
        },
        {
          path: "watchlist",
          name: "watchlist",
          meta: { title: "股票池", icon: "Star" },
          component: () => import("../views/Watchlist.vue"),
        },
        {
          path: "trade-plan",
          name: "trade-plan",
          meta: { title: "交易计划", icon: "Document" },
          component: () => import("../views/TradePlan.vue"),
        },
        {
          path: "position",
          name: "position",
          meta: { title: "持仓管理", icon: "Wallet" },
          component: () => import("../views/Position.vue"),
        },
        {
          path: "trade-record",
          name: "trade-record",
          meta: { title: "交易记录", icon: "List" },
          component: () => import("../views/TradeRecord.vue"),
        },
        {
          path: "review",
          name: "review",
          meta: { title: "交易复盘", icon: "EditPen" },
          component: () => import("../views/Review.vue"),
        },
        {
          path: "kline",
          name: "kline",
          meta: { title: "K 线行情", icon: "TrendCharts" },
          component: () => import("../views/Kline.vue"),
        },
        {
          path: "backtest",
          name: "backtest",
          meta: { title: "策略回测", icon: "DataAnalysis" },
          component: () => import("../views/Backtest.vue"),
        },
      ],
    },
  ],
});
