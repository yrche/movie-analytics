import { Router } from 'express';

export default function budgetRatingRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT
          movie_id,
          title,
          genre,
          release_year,
          budget,
          vote_average,
          sentiment_label
        FROM mv_budget_rating_scatter
        ORDER BY budget DESC
        LIMIT 1000
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
