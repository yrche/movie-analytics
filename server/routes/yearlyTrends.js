import { Router } from 'express';

export default function yearlyTrendsRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        'SELECT year, movie_count, avg_vote_average, avg_sentiment_score FROM mv_yearly_trends ORDER BY year',
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
