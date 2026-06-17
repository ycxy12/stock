# 个人 A 股交易系统 (stock-admin)

一套个人使用的交易决策系统:交易后台(股票池 / 交易计划 / 持仓 / 复盘 / 统计)、行情数据模块(日 K 抓取)、独立回测核心引擎(指标 / 策略 / 撮合 / 绩效),以及 Vue3 管理后台与可视化。

## 技术栈

- 前端:Vue3 + Vite + TypeScript + Element Plus + Pinia + ECharts + klinecharts
- 后端:Node.js + TypeScript + Fastify + better-sqlite3
- 回测核心:TypeScript 独立模块(`packages/backtest-core`)
- 测试:Vitest

## 目录结构

```text
stock-admin/
├── apps/admin/                # Vue3 管理后台
├── server/                    # Fastify 后端 + CLI
├── packages/backtest-core/    # 回测核心
└── data/stock.db              # SQLite 数据库文件
```

## 快速开始

```bash
# 安装依赖
pnpm install

# 初始化数据库 (建表)
pnpm db:init

# 启动后端 (默认 http://localhost:3001)
pnpm dev:server

# 启动前端 (默认 http://localhost:5173)
pnpm dev:admin
```

## 行情与回测 CLI

```bash
# 抓取单只股票日 K
pnpm market:fetch --symbol 002812 --start 20200101 --end 20260617 --adjust qfq

# 运行双均线回测
pnpm backtest:run --strategy ma-cross --symbol 002812 --start 20200101 --end 20260617 --cash 100000

# 输出回测报告
pnpm backtest:report --taskId 1
```

## 测试

```bash
pnpm test
```
