import { Router } from 'express';

export default function pipelineSummaryRouter(pool) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await pool.query(
        `
        SELECT dataset, layer, row_count
        FROM mv_pipeline_summary
        ORDER BY
          CASE layer
            WHEN 'ingestion' THEN 1
            WHEN 'transformation' THEN 2
            WHEN 'serving' THEN 3
            ELSE 4
          END,
          dataset
        `,
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
