import { Router } from 'express';

export default function sentimentSummaryRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT
          s.movie_id,
          d.title,
          s.positive_share,
          s.negative_share,
          s.avg_sentiment_score,
          s.review_count
        FROM mv_movie_sentiment_summary s
        JOIN dim_movies d ON d.movie_id = s.movie_id
        ORDER BY s.avg_sentiment_score DESC NULLS LAST, s.review_count DESC
        LIMIT 50
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
