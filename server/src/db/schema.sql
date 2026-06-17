-- 个人 A 股交易系统数据库结构 (SQLite)
-- 与文档第 5/8/14-16 节字段保持一致

-- 股票池
CREATE TABLE IF NOT EXISTS watchlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  market TEXT,
  industry TEXT,
  theme TEXT,
  logic TEXT,
  status TEXT NOT NULL DEFAULT 'watching',
  risk_level TEXT DEFAULT 'medium',
  remark TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 交易计划
CREATE TABLE IF NOT EXISTS trade_plan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  plan_type TEXT NOT NULL,
  buy_reason TEXT NOT NULL,
  buy_price_min REAL,
  buy_price_max REAL,
  stop_loss_price REAL,
  target_price_1 REAL,
  target_price_2 REAL,
  plan_position_ratio REAL,
  invalid_condition TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 真实交易记录
CREATE TABLE IF NOT EXISTS trade_record (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  direction TEXT NOT NULL,
  trade_date TEXT NOT NULL,
  price REAL NOT NULL,
  shares INTEGER NOT NULL,
  amount REAL NOT NULL,
  fee REAL DEFAULT 0,
  tax REAL DEFAULT 0,
  reason TEXT,
  is_plan_trade INTEGER DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 持仓
CREATE TABLE IF NOT EXISTS position (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  total_shares INTEGER NOT NULL,
  available_shares INTEGER NOT NULL,
  avg_cost REAL NOT NULL,
  latest_price REAL,
  market_value REAL,
  floating_pnl REAL,
  floating_pnl_ratio REAL,
  updated_at TEXT NOT NULL
);

-- 复盘记录
CREATE TABLE IF NOT EXISTS trade_review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trade_id INTEGER,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  review_date TEXT NOT NULL,
  result TEXT,
  correct_points TEXT,
  wrong_points TEXT,
  emotion_score INTEGER,
  discipline_score INTEGER,
  improvement TEXT,
  tags TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 日线行情
CREATE TABLE IF NOT EXISTS daily_bar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  trade_date TEXT NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL,
  amount REAL,
  amplitude REAL,
  pct_change REAL,
  change_amount REAL,
  turnover REAL,
  adjust_type TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(symbol, trade_date, adjust_type)
);

-- 交易日历
CREATE TABLE IF NOT EXISTS trade_calendar (
  trade_date TEXT PRIMARY KEY,
  is_open INTEGER NOT NULL
);

-- 回测任务
CREATE TABLE IF NOT EXISTS backtest_task (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  strategy_name TEXT NOT NULL,
  strategy_version TEXT NOT NULL,
  symbols TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  initial_cash REAL NOT NULL,
  config_json TEXT NOT NULL,
  result_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 回测成交记录
CREATE TABLE IF NOT EXISTS backtest_trade (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL,
  trade_date TEXT NOT NULL,
  price REAL NOT NULL,
  shares INTEGER NOT NULL,
  amount REAL NOT NULL,
  fee REAL NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL
);

-- 回测资金曲线
CREATE TABLE IF NOT EXISTS backtest_equity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL,
  trade_date TEXT NOT NULL,
  cash REAL NOT NULL,
  market_value REAL NOT NULL,
  total_asset REAL NOT NULL,
  drawdown REAL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trade_record_symbol ON trade_record(symbol);
CREATE INDEX IF NOT EXISTS idx_trade_record_date ON trade_record(trade_date);
CREATE INDEX IF NOT EXISTS idx_daily_bar_symbol_date ON daily_bar(symbol, trade_date);
CREATE INDEX IF NOT EXISTS idx_backtest_trade_task ON backtest_trade(task_id);
CREATE INDEX IF NOT EXISTS idx_backtest_equity_task ON backtest_equity(task_id);
