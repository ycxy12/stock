export interface PageQuery {
  pageNum: number;
  pageSize: number;
}

export function parsePageQuery(query: Record<string, unknown>): PageQuery {
  const pageNum = Math.max(1, Number(query.pageNum) || 1);
  const rawSize = Number(query.pageSize) || 10;
  const pageSize = Math.min(200, Math.max(1, rawSize));
  return { pageNum, pageSize };
}

export function offset(p: PageQuery): number {
  return (p.pageNum - 1) * p.pageSize;
}
