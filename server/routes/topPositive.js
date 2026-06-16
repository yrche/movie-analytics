import { Router } from 'express';

export default function topPositiveRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT
          dm.movie_id,
          dm.title,
          dm.genre,
          dm.release_year,
          dm.vote_average,
          ms.positive_share,
          CASE
            WHEN ms.positive_share >= 0.55 THEN 'positive'
            WHEN ms.negative_share >= 0.55 THEN 'negative'
            WHEN ms.review_count > 0 THEN 'neutral'
            ELSE 'unreviewed'
          END AS sentiment_label
        FROM mv_movie_sentiment_summary ms
        JOIN dim_movies dm ON dm.movie_id = ms.movie_id
        ORDER BY ms.positive_share DESC NULLS LAST, ms.review_count DESC, dm.vote_average DESC NULLS LAST
        LIMIT 10
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
