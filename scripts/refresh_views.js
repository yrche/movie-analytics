import { withPool } from '../lib/db.js';

await withPool(async pool => {
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_rating_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_movie_sentiment_summary');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_sentiment_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_year_pivot');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_decade_rating_pivot');
  await pool.query('REFRESH MATERIALIZED VIEW mv_budget_rating_scatter');
  await pool.query('REFRESH MATERIALIZED VIEW mv_yearly_trends');
  await pool.query('REFRESH MATERIALIZED VIEW mv_pipeline_summary');
  console.log('Materialized views refreshed');
});
