import { withPool } from '../lib/db.js';
import { runSqlFile } from '../lib/sql.js';

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');
  await runSqlFile(pool, 'db/init/03_dim_fact_schema.sql');
  if (process.env.SEED_DEMO_DATA !== 'false') {
    await runSqlFile(pool, 'db/init/05_seed_demo_data.sql');
  }
  await runSqlFile(pool, 'transformation/sql/clean_movies.sql');
  await runSqlFile(pool, 'transformation/sql/match_reviews.sql');
  await runSqlFile(pool, 'db/init/04_materialized_views.sql');
  console.log('Database bootstrap complete');
});
