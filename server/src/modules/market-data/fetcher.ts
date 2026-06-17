import { AppError } from "../../common/errors.js";

export type AdjustType = "qfq" | "hfq" | "none";

export interface FetchedBar {
  symbol: string;
  tradeDate: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  amplitude: number;
  pctChange: number;
  changeAmount: number;
  turnover: number;
  adjustType: AdjustType;
}

const FQT: Record<AdjustType, number> = { none: 0, qfq: 1, hfq: 2 };

/** 根据股票代码推断东方财富 secid (1=沪市, 0=深市/北交所) */
export function toSecId(symbol: string): string {
  const code = symbol.trim();
  if (code.startsWith("6") || code.startsWith("5") || code.startsWith("11")) {
    return `1.${code}`;
  }
  return `0.${code}`;
}

function normDate(d: string): string {
  // 接受 20200101 或 2020-01-01, 统一为 YYYYMMDD
  return d.replace(/-/g, "");
}

/**
 * 从东方财富抓取日 K 数据。
 * 接口: https://push2his.eastmoney.com/api/qt/stock/kline/get
 */
export async function fetchDailyBars(
  symbol: string,
  start: string,
  end: string,
  adjust: AdjustType = "qfq",
): Promise<FetchedBar[]> {
  const secid = toSecId(symbol);
  const params = new URLSearchParams({
    secid,
    fields1: "f1,f2,f3,f4,f5,f6",
    fields2: "f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61",
    klt: "101",
    fqt: String(FQT[adjust]),
    beg: normDate(start),
    end: normDate(end),
  });
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?${params.toString()}`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Referer: "https://quote.eastmoney.com/",
      },
    });
  } catch (e) {
    throw new AppError(`行情接口请求失败: ${(e as Error).message}`, 502);
  }

  if (!res.ok) {
    throw new AppError(`行情接口返回 ${res.status}`, 502);
  }

  const json = (await res.json()) as {
    data?: { code: string; name: string; klines?: string[] };
  };

  if (!json.data || !json.data.klines) {
    throw new AppError(`未获取到 ${symbol} 的行情数据 (可能代码错误或无数据)`, 404);
  }

  return json.data.klines.map((line) => {
    const [
      date,
      open,
      close,
      high,
      low,
      volume,
      amount,
      amplitude,
      pctChange,
      changeAmount,
      turnover,
    ] = line.split(",");
    return {
      symbol,
      tradeDate: date,
      open: Number(open),
      close: Number(close),
      high: Number(high),
      low: Number(low),
      volume: Number(volume),
      amount: Number(amount),
      amplitude: Number(amplitude),
      pctChange: Number(pctChange),
      changeAmount: Number(changeAmount),
      turnover: Number(turnover),
      adjustType: adjust,
    };
  });
}
