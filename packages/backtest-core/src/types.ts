export interface Bar {
  symbol: string;
  tradeDate: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  pctChange?: number;
  /** 前收盘价, 用于涨跌停判断 (引擎填充) */
  prevClose?: number;
}

export interface Position {
  symbol: string;
  totalShares: number;
  availableShares: number;
  frozenShares: number;
  avgCost: number;
}

export type AdjustType = "qfq" | "hfq" | "none";

export type LimitRuleType = "main_board" | "st" | "growth" | "star" | "bse";

export interface BacktestConfig {
  symbols: string[];
  startDate: string;
  endDate: string;
  initialCash: number;
  adjustType: AdjustType;
  commissionRate: number;
  minCommission: number;
  stampDutyRate: number;
  transferFeeRate: number;
  slippageRate: number;
  lotSize: number;
  /** 涨跌停规则, 默认主板 ±10% */
  limitRule?: LimitRuleType;
  /** 是否强制成交量约束 (默认 false) */
  enforceVolumeLimit?: boolean;
  benchmark?: string;
}

export const defaultBacktestConfig: BacktestConfig = {
  symbols: [],
  startDate: "20200101",
  endDate: "20260617",
  initialCash: 100000,
  adjustType: "qfq",
  commissionRate: 0.00025,
  minCommission: 5,
  stampDutyRate: 0.0005,
  transferFeeRate: 0.00001,
  slippageRate: 0.001,
  lotSize: 100,
  benchmark: "000300",
};

export interface BacktestTrade {
  symbol: string;
  direction: "buy" | "sell";
  tradeDate: string;
  price: number;
  shares: number;
  amount: number;
  fee: number;
  reason?: string;
}

export interface EquityPoint {
  tradeDate: string;
  cash: number;
  marketValue: number;
  totalAsset: number;
  drawdown: number;
}
