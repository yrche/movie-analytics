import { Router } from 'express';

export default function topMoviesRouter(pool) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const requestedLimit = Number(req.query.limit ?? 10);
      const limit = Number.isInteger(requestedLimit)
        ? Math.min(Math.max(requestedLimit, 1), 100)
        : 10;
      const { rows } = await pool.query(
        `
        SELECT
          dm.movie_id,
          dm.title,
          dm.genre,
          dm.release_year,
          dm.vote_average,
          CASE
            WHEN ms.positive_share >= 0.55 THEN 'positive'
            WHEN ms.negative_share >= 0.55 THEN 'negative'
            WHEN ms.review_count > 0 THEN 'neutral'
            ELSE 'unreviewed'
          END AS sentiment_label
        FROM dim_movies dm
        LEFT JOIN mv_movie_sentiment_summary ms ON ms.movie_id = dm.movie_id
        ORDER BY dm.vote_average DESC NULLS LAST, dm.revenue DESC NULLS LAST
        LIMIT $1
        `,
        [limit],
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
