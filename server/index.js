import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { createPool } from '../lib/db.js';
import { runSqlFile } from '../lib/sql.js';
import { getConfig } from '../lib/config.js';

import genreStatsRouter from './routes/genreStats.js';
import yearlyTrendsRouter from './routes/yearlyTrends.js';
import sentimentSummaryRouter from './routes/sentimentSummary.js';
import topMoviesRouter from './routes/topMovies.js';
import pipelineSummaryRouter from './routes/pipelineSummary.js';
import genrePivotRouter from './routes/genrePivot.js';
import genreRatingsRouter from './routes/genreRatings.js';
import genreSentimentRouter from './routes/genreSentiment.js';
import topPositiveRouter from './routes/topPositive.js';
import budgetRatingRouter from './routes/budgetRating.js';

const config = getConfig();
const pool = createPool();
const app = express();

async function bootstrap() {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');
  await runSqlFile(pool, 'db/init/03_dim_fact_schema.sql');
  if (process.env.SEED_DEMO_DATA !== 'false') {
    await runSqlFile(pool, 'db/init/05_seed_demo_data.sql');
  }
  await runSqlFile(pool, 'transformation/sql/clean_movies.sql');
  await runSqlFile(pool, 'transformation/sql/match_reviews.sql');
  await runSqlFile(pool, 'db/init/04_materialized_views.sql');
}

app.use(cors());
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    const result = await pool.query('SELECT 1 AS ok');
    res.json({ ok: true, db: result.rows[0].ok === 1 });
  } catch (error) {
    res.status(503).json({ ok: false, db: false, error: error.message });
  }
});

app.use('/api/genre-stats', genreStatsRouter(pool));
app.use('/api/yearly-trends', yearlyTrendsRouter(pool));
app.use('/api/sentiment-summary', sentimentSummaryRouter(pool));
app.use('/api/top-movies', topMoviesRouter(pool));
app.use('/api/pipeline-summary', pipelineSummaryRouter(pool));
app.use('/api/genre-pivot', genrePivotRouter(pool));
app.use('/api/genre-ratings', genreRatingsRouter(pool));
app.use('/api/genre-sentiment', genreSentimentRouter(pool));
app.use('/api/top-positive', topPositiveRouter(pool));
app.use('/api/budget-rating', budgetRatingRouter(pool));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: error.message ?? 'Internal Server Error' });
});

await bootstrap();

if (process.env.DISABLE_CRON !== 'true') {
  cron.schedule('0 */6 * * *', async () => {
    try {
      await pool.query('REFRESH MATERIALIZED VIEW mv_genre_stats');
      await pool.query('REFRESH MATERIALIZED VIEW mv_genre_rating_stats');
      await pool.query('REFRESH MATERIALIZED VIEW mv_movie_sentiment_summary');
      await pool.query('REFRESH MATERIALIZED VIEW mv_genre_sentiment_stats');
      await pool.query('REFRESH MATERIALIZED VIEW mv_genre_year_pivot');
      await pool.query('REFRESH MATERIALIZED VIEW mv_genre_decade_rating_pivot');
      await pool.query('REFRESH MATERIALIZED VIEW mv_budget_rating_scatter');
      await pool.query('REFRESH MATERIALIZED VIEW mv_yearly_trends');
      await pool.query('REFRESH MATERIALIZED VIEW mv_pipeline_summary');
      console.log('Scheduled refresh complete');
    } catch (error) {
      console.error('Scheduled refresh failed', error);
    }
  });
}

app.listen(config.port, () => {
  console.log(`API listening on port ${config.port}`);
});
