import { getDb, nowIso } from "../../db/index.js";
import type { AdjustType, FetchedBar } from "./fetcher.js";

export interface DailyBar {
  symbol: string;
  tradeDate: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  amplitude: number | null;
  pctChange: number | null;
  changeAmount: number | null;
  turnover: number | null;
  adjustType: string | null;
}

const COLS = `symbol, trade_date AS tradeDate, open, high, low, close, volume,
  amount, amplitude, pct_change AS pctChange, change_amount AS changeAmount,
  turnover, adjust_type AS adjustType`;

/** 批量写入 (按 symbol+date+adjust 去重覆盖) */
export function saveDailyBars(bars: FetchedBar[]): number {
  const db = getDb();
  const ts = nowIso();
  const stmt = db.prepare(
    `INSERT INTO daily_bar
       (symbol, trade_date, open, high, low, close, volume, amount, amplitude,
        pct_change, change_amount, turnover, adjust_type, created_at)
     VALUES (@symbol, @tradeDate, @open, @high, @low, @close, @volume, @amount,
        @amplitude, @pctChange, @changeAmount, @turnover, @adjustType, @ts)
     ON CONFLICT(symbol, trade_date, adjust_type) DO UPDATE SET
        open=excluded.open, high=excluded.high, low=excluded.low,
        close=excluded.close, volume=excluded.volume, amount=excluded.amount,
        amplitude=excluded.amplitude, pct_change=excluded.pct_change,
        change_amount=excluded.change_amount, turnover=excluded.turnover`,
  );
  const tx = db.transaction((rows: FetchedBar[]) => {
    for (const r of rows) stmt.run({ ...r, ts });
  });
  tx(bars);
  return bars.length;
}

export function queryDailyBars(
  symbol: string,
  adjust: AdjustType = "qfq",
  start?: string,
  end?: string,
): DailyBar[] {
  const db = getDb();
  const where: string[] = ["symbol = @symbol", "adjust_type = @adjust"];
  const params: Record<string, unknown> = { symbol, adjust };
  if (start) {
    where.push("trade_date >= @start");
    params.start = start;
  }
  if (end) {
    where.push("trade_date <= @end");
    params.end = end;
  }
  return db
    .prepare(
      `SELECT ${COLS} FROM daily_bar WHERE ${where.join(" AND ")}
       ORDER BY trade_date ASC`,
    )
    .all(params) as DailyBar[];
}

export interface TradeMarker {
  tradeDate: string;
  direction: string;
  price: number;
  shares: number;
}

/** 某只股票的真实买卖点 (用于 K 线标注) */
export function tradeMarkers(symbol: string): TradeMarker[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT trade_date AS tradeDate, direction, price, shares
       FROM trade_record WHERE symbol = ? ORDER BY trade_date ASC`,
    )
    .all(symbol) as TradeMarker[];
}

/** 已入库的股票代码列表 */
export function listSymbols(): Array<{ symbol: string; count: number }> {
  const db = getDb();
  return db
    .prepare(
      `SELECT symbol, COUNT(*) AS count FROM daily_bar GROUP BY symbol ORDER BY symbol`,
    )
    .all() as Array<{ symbol: string; count: number }>;
}
