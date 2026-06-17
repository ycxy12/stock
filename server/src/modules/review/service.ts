import { z } from "zod";
import { getDb, nowIso } from "../../db/index.js";
import { NotFoundError } from "../../common/errors.js";
import { offset, parsePageQuery } from "../../common/pagination.js";
import { page, type PageResult } from "../../common/response.js";

export const createReviewSchema = z.object({
  tradeId: z.number().optional(),
  symbol: z.string().min(1, "股票代码必填"),
  name: z.string().min(1, "股票名称必填"),
  reviewDate: z.string().min(1, "复盘日期必填"),
  result: z.string().optional(),
  correctPoints: z.string().optional(),
  wrongPoints: z.string().optional(),
  emotionScore: z.number().int().min(1).max(5).optional(),
  disciplineScore: z.number().int().min(1).max(5).optional(),
  improvement: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export const updateReviewSchema = createReviewSchema.partial();

export type CreateReviewReq = z.infer<typeof createReviewSchema>;
export type UpdateReviewReq = z.infer<typeof updateReviewSchema>;

export interface Review {
  id: number;
  tradeId: number | null;
  symbol: string;
  name: string;
  reviewDate: string;
  result: string | null;
  correctPoints: string | null;
  wrongPoints: string | null;
  emotionScore: number | null;
  disciplineScore: number | null;
  improvement: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

interface ReviewRow extends Omit<Review, "tags"> {
  tags: string | null;
}

const COLS = `id, trade_id AS tradeId, symbol, name, review_date AS reviewDate,
  result, correct_points AS correctPoints, wrong_points AS wrongPoints,
  emotion_score AS emotionScore, discipline_score AS disciplineScore,
  improvement, tags, created_at AS createdAt, updated_at AS updatedAt`;

function toReview(row: ReviewRow): Review {
  return {
    ...row,
    tags: row.tags ? row.tags.split(",").filter(Boolean) : [],
  };
}

export function listReviews(
  query: Record<string, unknown>,
): PageResult<Review> {
  const db = getDb();
  const p = parsePageQuery(query);
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (query.symbol) {
    where.push("symbol = @symbol");
    params.symbol = query.symbol;
  }
  if (query.tag) {
    where.push("tags LIKE @tag");
    params.tag = `%${query.tag}%`;
  }
  if (query.disciplineScore) {
    where.push("discipline_score = @disciplineScore");
    params.disciplineScore = Number(query.disciplineScore);
  }
  if (query.emotionScore) {
    where.push("emotion_score = @emotionScore");
    params.emotionScore = Number(query.emotionScore);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM trade_review ${whereSql}`)
    .get(params) as { c: number };

  const rows = db
    .prepare(
      `SELECT ${COLS} FROM trade_review ${whereSql}
       ORDER BY review_date DESC, id DESC LIMIT @limit OFFSET @off`,
    )
    .all({ ...params, limit: p.pageSize, off: offset(p) }) as ReviewRow[];

  return page(rows.map(toReview), total.c, p.pageNum, p.pageSize);
}

export function getReview(id: number): Review {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${COLS} FROM trade_review WHERE id = ?`)
    .get(id) as ReviewRow | undefined;
  if (!row) throw new NotFoundError("复盘记录不存在");
  return toReview(row);
}

export function createReview(req: CreateReviewReq): Review {
  const db = getDb();
  const ts = nowIso();
  const info = db
    .prepare(
      `INSERT INTO trade_review
       (trade_id, symbol, name, review_date, result, correct_points, wrong_points,
        emotion_score, discipline_score, improvement, tags, created_at, updated_at)
       VALUES (@tradeId, @symbol, @name, @reviewDate, @result, @correctPoints,
        @wrongPoints, @emotionScore, @disciplineScore, @improvement, @tags, @ts, @ts)`,
    )
    .run({
      tradeId: req.tradeId ?? null,
      symbol: req.symbol,
      name: req.name,
      reviewDate: req.reviewDate,
      result: req.result ?? null,
      correctPoints: req.correctPoints ?? null,
      wrongPoints: req.wrongPoints ?? null,
      emotionScore: req.emotionScore ?? null,
      disciplineScore: req.disciplineScore ?? null,
      improvement: req.improvement ?? null,
      tags: req.tags?.length ? req.tags.join(",") : null,
      ts,
    });
  return getReview(Number(info.lastInsertRowid));
}

export function updateReview(id: number, req: UpdateReviewReq): Review {
  const db = getDb();
  const existing = getReview(id);
  const merged = {
    tradeId: req.tradeId !== undefined ? req.tradeId : existing.tradeId,
    symbol: req.symbol ?? existing.symbol,
    name: req.name ?? existing.name,
    reviewDate: req.reviewDate ?? existing.reviewDate,
    result: req.result !== undefined ? req.result : existing.result,
    correctPoints:
      req.correctPoints !== undefined
        ? req.correctPoints
        : existing.correctPoints,
    wrongPoints:
      req.wrongPoints !== undefined ? req.wrongPoints : existing.wrongPoints,
    emotionScore:
      req.emotionScore !== undefined
        ? req.emotionScore
        : existing.emotionScore,
    disciplineScore:
      req.disciplineScore !== undefined
        ? req.disciplineScore
        : existing.disciplineScore,
    improvement:
      req.improvement !== undefined ? req.improvement : existing.improvement,
    tags: req.tags !== undefined ? req.tags : existing.tags,
    ts: nowIso(),
    id,
  };
  db.prepare(
    `UPDATE trade_review SET trade_id=@tradeId, symbol=@symbol, name=@name,
     review_date=@reviewDate, result=@result, correct_points=@correctPoints,
     wrong_points=@wrongPoints, emotion_score=@emotionScore,
     discipline_score=@disciplineScore, improvement=@improvement, tags=@tags,
     updated_at=@ts WHERE id=@id`,
  ).run({
    ...merged,
    tags: merged.tags?.length ? merged.tags.join(",") : null,
  });
  return getReview(id);
}

export function deleteReview(id: number): void {
  const db = getDb();
  getReview(id);
  db.prepare("DELETE FROM trade_review WHERE id = ?").run(id);
}

export function tagStatistics(): Array<{ tag: string; count: number }> {
  const db = getDb();
  const rows = db
    .prepare("SELECT tags FROM trade_review WHERE tags IS NOT NULL AND tags != ''")
    .all() as Array<{ tags: string }>;
  const counter = new Map<string, number>();
  for (const r of rows) {
    for (const tag of r.tags.split(",").filter(Boolean)) {
      counter.set(tag, (counter.get(tag) ?? 0) + 1);
    }
  }
  return [...counter.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);
}
