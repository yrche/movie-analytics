import { Router } from 'express';

export default function genreRatingsRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT genre, avg_vote_average, movie_count
        FROM mv_genre_rating_stats
        ORDER BY avg_vote_average DESC NULLS LAST, movie_count DESC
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
