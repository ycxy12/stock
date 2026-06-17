export interface ApiResult<T> {
  code: number;
  msg: string;
  data: T;
  success: boolean;
}

export interface PageResult<T> {
  records: T[];
  totalCount: number;
  pageNum: number;
  pageSize: number;
}

export function ok<T>(data: T, msg = "ok"): ApiResult<T> {
  return { code: 0, msg, data, success: true };
}

export function fail(msg: string, code = 500): ApiResult<null> {
  return { code, msg, data: null, success: false };
}

export function page<T>(
  records: T[],
  totalCount: number,
  pageNum: number,
  pageSize: number,
): PageResult<T> {
  return { records, totalCount, pageNum, pageSize };
}
