import { Router } from 'express';

export default function genreSentimentRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT
          genre,
          positive_share,
          negative_share,
          neutral_share,
          review_count
        FROM mv_genre_sentiment_stats
        WHERE review_count > 0
        ORDER BY review_count DESC, genre
        LIMIT 20
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
