import { withPool } from '../lib/db.js';
import { runSqlFile } from '../lib/sql.js';

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');
  await runSqlFile(pool, 'db/init/03_dim_fact_schema.sql');
  await runSqlFile(pool, 'transformation/sql/clean_movies.sql');
  await runSqlFile(pool, 'transformation/sql/match_reviews.sql');
  await runSqlFile(pool, 'db/init/04_materialized_views.sql');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_rating_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_movie_sentiment_summary');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_sentiment_stats');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_year_pivot');
  await pool.query('REFRESH MATERIALIZED VIEW mv_genre_decade_rating_pivot');
  await pool.query('REFRESH MATERIALIZED VIEW mv_budget_rating_scatter');
  await pool.query('REFRESH MATERIALIZED VIEW mv_yearly_trends');
  await pool.query('REFRESH MATERIALIZED VIEW mv_pipeline_summary');
  console.log('Transformation complete');
});
