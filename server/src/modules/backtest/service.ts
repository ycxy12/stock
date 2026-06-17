import {
  MaCrossStrategy,
  analyze,
  defaultBacktestConfig,
  runBacktest,
  type Bar,
  type BacktestConfig,
  type Strategy,
} from "@stock/backtest-core";
import { getDb, nowIso } from "../../db/index.js";
import { AppError, NotFoundError } from "../../common/errors.js";
import { offset, parsePageQuery } from "../../common/pagination.js";
import { page, type PageResult } from "../../common/response.js";

export interface BacktestTaskRow {
  id: number;
  name: string;
  strategyName: string;
  strategyVersion: string;
  symbols: string;
  startDate: string;
  endDate: string;
  initialCash: number;
  configJson: string;
  resultJson: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const COLS = `id, name, strategy_name AS strategyName,
  strategy_version AS strategyVersion, symbols, start_date AS startDate,
  end_date AS endDate, initial_cash AS initialCash, config_json AS configJson,
  result_json AS resultJson, status, created_at AS createdAt,
  updated_at AS updatedAt`;

export interface CreateBacktestReq {
  name: string;
  strategy: string;
  symbols: string[];
  startDate: string;
  endDate: string;
  initialCash?: number;
  params?: Record<string, number>;
  config?: Partial<BacktestConfig>;
}

function buildStrategy(
  name: string,
  params?: Record<string, number>,
): Strategy {
  switch (name) {
    case "ma-cross":
      return new MaCrossStrategy(
        params?.shortPeriod ?? 5,
        params?.longPeriod ?? 20,
        params?.buyShares ?? 1000,
      );
    default:
      throw new AppError(`未知策略: ${name}`);
  }
}

function loadBars(
  symbols: string[],
  adjust: string,
): Map<string, Bar[]> {
  const db = getDb();
  const map = new Map<string, Bar[]>();
  for (const symbol of symbols) {
    const rows = db
      .prepare(
        `SELECT symbol, trade_date AS tradeDate, open, high, low, close,
                volume, amount, pct_change AS pctChange
         FROM daily_bar WHERE symbol = ? AND adjust_type = ?
         ORDER BY trade_date ASC`,
      )
      .all(symbol, adjust) as Bar[];
    map.set(symbol, rows);
  }
  return map;
}

export interface BacktestRunOutput {
  taskId: number;
  performance: ReturnType<typeof analyze>;
  tradeCount: number;
  equityPoints: number;
}

/** 创建并执行回测任务, 落库成交与资金曲线 */
export function createAndRunBacktest(
  req: CreateBacktestReq,
): BacktestRunOutput {
  const db = getDb();
  const ts = nowIso();
  const config: BacktestConfig = {
    ...defaultBacktestConfig,
    ...req.config,
    symbols: req.symbols,
    startDate: req.startDate,
    endDate: req.endDate,
    initialCash: req.initialCash ?? defaultBacktestConfig.initialCash,
  };

  const strategy = buildStrategy(req.strategy, req.params);

  // 校验有行情数据
  const bars = loadBars(config.symbols, config.adjustType);
  const totalBars = [...bars.values()].reduce((a, b) => a + b.length, 0);
  if (totalBars === 0) {
    throw new AppError(
      `无行情数据, 请先执行 market:fetch 抓取 ${config.symbols.join(",")}`,
    );
  }

  const taskInfo = db
    .prepare(
      `INSERT INTO backtest_task
       (name, strategy_name, strategy_version, symbols, start_date, end_date,
        initial_cash, config_json, status, created_at, updated_at)
       VALUES (@name, @strategyName, @strategyVersion, @symbols, @startDate,
        @endDate, @initialCash, @configJson, 'running', @ts, @ts)`,
    )
    .run({
      name: req.name,
      strategyName: strategy.name,
      strategyVersion: strategy.version,
      symbols: config.symbols.join(","),
      startDate: config.startDate,
      endDate: config.endDate,
      initialCash: config.initialCash,
      configJson: JSON.stringify(config),
      ts,
    });
  const taskId = Number(taskInfo.lastInsertRowid);

  try {
    const result = runBacktest(strategy, config, bars);
    const performance = analyze(
      result.equityCurve,
      result.trades,
      config.initialCash,
    );

    const insertTrade = db.prepare(
      `INSERT INTO backtest_trade
       (task_id, symbol, direction, trade_date, price, shares, amount, fee, reason, created_at)
       VALUES (@taskId, @symbol, @direction, @tradeDate, @price, @shares, @amount, @fee, @reason, @ts)`,
    );
    const insertEquity = db.prepare(
      `INSERT INTO backtest_equity
       (task_id, trade_date, cash, market_value, total_asset, drawdown, created_at)
       VALUES (@taskId, @tradeDate, @cash, @marketValue, @totalAsset, @drawdown, @ts)`,
    );
    const persist = db.transaction(() => {
      for (const t of result.trades)
        insertTrade.run({ ...t, taskId, reason: t.reason ?? null, ts });
      for (const e of result.equityCurve)
        insertEquity.run({ ...e, taskId, ts });
      db.prepare(
        `UPDATE backtest_task SET status='success', result_json=@result, updated_at=@ts WHERE id=@id`,
      ).run({ result: JSON.stringify(performance), ts: nowIso(), id: taskId });
    });
    persist();

    return {
      taskId,
      performance,
      tradeCount: result.trades.length,
      equityPoints: result.equityCurve.length,
    };
  } catch (e) {
    db.prepare(
      `UPDATE backtest_task SET status='failed', updated_at=? WHERE id=?`,
    ).run(nowIso(), taskId);
    throw e;
  }
}

export function listTasks(
  query: Record<string, unknown>,
): PageResult<BacktestTaskRow> {
  const db = getDb();
  const p = parsePageQuery(query);
  const total = db
    .prepare("SELECT COUNT(*) AS c FROM backtest_task")
    .get() as { c: number };
  const records = db
    .prepare(
      `SELECT ${COLS} FROM backtest_task
       ORDER BY created_at DESC LIMIT @limit OFFSET @off`,
    )
    .all({ limit: p.pageSize, off: offset(p) }) as BacktestTaskRow[];
  return page(records, total.c, p.pageNum, p.pageSize);
}

export function getTask(id: number): BacktestTaskRow {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM backtest_task WHERE id = ?`)
    .get(id) as BacktestTaskRow | undefined;
  if (!row) throw new NotFoundError("回测任务不存在");
  return row;
}

export function getTaskTrades(id: number) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, symbol, direction, trade_date AS tradeDate, price, shares,
              amount, fee, reason
       FROM backtest_trade WHERE task_id = ? ORDER BY trade_date ASC, id ASC`,
    )
    .all(id);
}

export function getTaskEquity(id: number) {
  const db = getDb();
  return db
    .prepare(
      `SELECT trade_date AS tradeDate, cash, market_value AS marketValue,
              total_asset AS totalAsset, drawdown
       FROM backtest_equity WHERE task_id = ? ORDER BY trade_date ASC`,
    )
    .all(id);
}

export function deleteTask(id: number): void {
  const db = getDb();
  getTask(id);
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM backtest_trade WHERE task_id = ?").run(id);
    db.prepare("DELETE FROM backtest_equity WHERE task_id = ?").run(id);
    db.prepare("DELETE FROM backtest_task WHERE id = ?").run(id);
  });
  tx();
}
