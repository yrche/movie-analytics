import { Router } from 'express';

export default function genrePivotRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT
          genre,
          before_1970,
          y1970s,
          y1980s,
          y1990s,
          y2000s,
          y2010s,
          y2020s,
          y2030s,
          movie_count
        FROM mv_genre_decade_rating_pivot
        ORDER BY movie_count DESC, genre
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
