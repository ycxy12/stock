export interface Watchlist {
  id: number;
  symbol: string;
  name: string;
  market?: string;
  industry?: string;
  theme?: string;
  logic?: string;
  status: string;
  riskLevel?: string;
  remark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TradePlan {
  id: number;
  symbol: string;
  name: string;
  planType: string;
  buyReason: string;
  buyPriceMin?: number;
  buyPriceMax?: number;
  stopLossPrice?: number;
  targetPrice1?: number;
  targetPrice2?: number;
  planPositionRatio?: number;
  invalidCondition?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface TradeRecord {
  id: number;
  planId?: number;
  symbol: string;
  name: string;
  direction: string;
  tradeDate: string;
  price: number;
  shares: number;
  amount: number;
  fee: number;
  tax: number;
  reason?: string;
  isPlanTrade: number;
  createdAt: string;
  updatedAt: string;
}

export interface Position {
  id: number;
  symbol: string;
  name: string;
  totalShares: number;
  availableShares: number;
  avgCost: number;
  latestPrice?: number;
  marketValue?: number;
  floatingPnl?: number;
  floatingPnlRatio?: number;
  updatedAt: string;
}

export interface Review {
  id: number;
  tradeId?: number;
  symbol: string;
  name: string;
  reviewDate: string;
  result?: string;
  correctPoints?: string;
  wrongPoints?: string;
  emotionScore?: number;
  disciplineScore?: number;
  improvement?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalAsset: number;
  totalPnl: number;
  monthPnl: number;
  positionMarketValue: number;
  availableCash: number;
  tradeCount: number;
  winRate: number;
  avgProfit: number;
  avgLoss: number;
  maxSingleLoss: number;
  executionPlanRate: number;
}

export interface BacktestTask {
  id: number;
  name: string;
  strategyName: string;
  strategyVersion: string;
  symbols: string;
  startDate: string;
  endDate: string;
  initialCash: number;
  resultJson?: string;
  status: string;
  createdAt: string;
}

export const PLAN_TYPE_LABELS: Record<string, string> = {
  trend_repair: "趋势修复",
  breakout: "平台突破",
  earnings_preview: "业绩预期",
  cycle_reversal: "周期反转",
  value_repair: "估值修复",
};

export const PLAN_STATUS_LABELS: Record<string, string> = {
  pending: "计划中",
  executed: "已执行",
  cancelled: "已取消",
  expired: "已失效",
};

export const WATCH_STATUS_LABELS: Record<string, string> = {
  watching: "观察中",
  waiting: "等买点",
  holding: "已持仓",
  sold: "已卖出",
  disabled: "暂不关注",
};

export const RISK_LABELS: Record<string, string> = {
  low: "低",
  medium: "中",
  high: "高",
};
