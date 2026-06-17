import { del, get, post, put, type PageResult } from "./request.js";
import type {
  BacktestTask,
  DashboardStats,
  Position,
  Review,
  TradePlan,
  TradeRecord,
  Watchlist,
} from "../types.js";

// 股票池
export const watchlistApi = {
  page: (params: Record<string, unknown>) =>
    get<PageResult<Watchlist>>("/watchlist/page", params),
  create: (data: Partial<Watchlist>) => post<Watchlist>("/watchlist", data),
  update: (id: number, data: Partial<Watchlist>) =>
    put<Watchlist>(`/watchlist/${id}`, data),
  remove: (id: number) => del(`/watchlist/${id}`),
};

// 交易计划
export const tradePlanApi = {
  page: (params: Record<string, unknown>) =>
    get<PageResult<TradePlan>>("/trade-plans/page", params),
  create: (data: Partial<TradePlan>) => post<TradePlan>("/trade-plans", data),
  update: (id: number, data: Partial<TradePlan>) =>
    put<TradePlan>(`/trade-plans/${id}`, data),
  updateStatus: (id: number, status: string) =>
    put<TradePlan>(`/trade-plans/${id}/status`, { status }),
  remove: (id: number) => del(`/trade-plans/${id}`),
};

// 交易记录
export const tradeRecordApi = {
  page: (params: Record<string, unknown>) =>
    get<PageResult<TradeRecord>>("/trade-records/page", params),
  create: (data: Record<string, unknown>) =>
    post<TradeRecord>("/trade-records", data),
  update: (id: number, data: Record<string, unknown>) =>
    put<TradeRecord>(`/trade-records/${id}`, data),
  remove: (id: number) => del(`/trade-records/${id}`),
  statistics: () => get<Record<string, number>>("/trade-records/statistics"),
};

// 持仓
export const positionApi = {
  list: () => get<Position[]>("/positions"),
  recalculate: () => put<Position[]>("/positions/recalculate"),
  updatePrice: (symbol: string, latestPrice: number) =>
    put<Position>(`/positions/${symbol}/price`, { latestPrice }),
};

// 复盘
export const reviewApi = {
  page: (params: Record<string, unknown>) =>
    get<PageResult<Review>>("/reviews/page", params),
  create: (data: Partial<Review>) => post<Review>("/reviews", data),
  update: (id: number, data: Partial<Review>) =>
    put<Review>(`/reviews/${id}`, data),
  remove: (id: number) => del(`/reviews/${id}`),
  tagStats: () =>
    get<Array<{ tag: string; count: number }>>("/reviews/tags/statistics"),
};

// 统计
export const statsApi = {
  dashboard: () => get<DashboardStats>("/statistics/dashboard"),
  monthlyPnl: () =>
    get<Array<{ month: string; pnl: number }>>("/statistics/monthly-pnl"),
  equityCurve: () =>
    get<Array<{ date: string; realizedCumulative: number }>>(
      "/statistics/equity-curve",
    ),
  pnlDistribution: () =>
    get<Array<{ bucket: string; count: number }>>(
      "/statistics/pnl-distribution",
    ),
};

// 行情
export interface DailyBar {
  symbol: string;
  tradeDate: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
export interface TradeMarker {
  tradeDate: string;
  direction: string;
  price: number;
  shares: number;
}
export const marketApi = {
  symbols: () => get<Array<{ symbol: string; count: number }>>("/market/symbols"),
  daily: (symbol: string, params: Record<string, unknown>) =>
    get<DailyBar[]>(`/market/daily/${symbol}`, params),
  markers: (symbol: string) => get<TradeMarker[]>(`/market/markers/${symbol}`),
  fetch: (data: {
    symbol: string;
    start?: string;
    end?: string;
    adjust?: string;
  }) => post<{ count: number }>("/market/fetch", data),
};

// 回测
export const backtestApi = {
  page: (params: Record<string, unknown>) =>
    get<PageResult<BacktestTask>>("/backtests/page", params),
  run: (data: Record<string, unknown>) => post("/backtests/run", data),
  detail: (id: number) => get<BacktestTask>(`/backtests/${id}`),
  trades: (id: number) =>
    get<Array<Record<string, unknown>>>(`/backtests/${id}/trades`),
  equity: (id: number) =>
    get<
      Array<{
        tradeDate: string;
        cash: number;
        marketValue: number;
        totalAsset: number;
        drawdown: number;
      }>
    >(`/backtests/${id}/equity`),
  remove: (id: number) => del(`/backtests/${id}`),
};
