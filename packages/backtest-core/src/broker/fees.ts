import type { BacktestConfig } from "../types.js";

/** 佣金 = max(成交额 × 佣金率, 最低佣金) */
export function commission(amount: number, config: BacktestConfig): number {
  return Math.max(amount * config.commissionRate, config.minCommission);
}

/** 过户费 = 成交额 × 过户费率 */
export function transferFee(amount: number, config: BacktestConfig): number {
  return amount * config.transferFeeRate;
}

/** 印花税 (仅卖出) = 成交额 × 印花税率 */
export function stampDuty(amount: number, config: BacktestConfig): number {
  return amount * config.stampDutyRate;
}

/** 买入总费用 = 佣金 + 过户费 */
export function buyFee(amount: number, config: BacktestConfig): number {
  return commission(amount, config) + transferFee(amount, config);
}

/** 卖出总费用 = 佣金 + 印花税 + 过户费 */
export function sellFee(amount: number, config: BacktestConfig): number {
  return (
    commission(amount, config) +
    stampDuty(amount, config) +
    transferFee(amount, config)
  );
}
