import { Router } from 'express';

export default function genreStatsRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        'SELECT genre, release_year, avg_vote_average, movie_count FROM mv_genre_stats ORDER BY genre, release_year',
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
