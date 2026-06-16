import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();

function normalizeSentiment(value) {
  const sentiment = String(value ?? 'unknown').toLowerCase();
  if (['positive', 'negative', 'neutral'].includes(sentiment)) {
    return sentiment;
  }
  return 'unknown';
}

async function insertReview(pool, event, index) {
  const reviewText = event.review_text ?? event.review ?? event.text;
  if (!reviewText) {
    return false;
  }

  const reviewId = event.review_id ?? `stream-${String(index).padStart(8, '0')}`;
  const movieTitle = event.movie_title ?? event.title ?? event.movie ?? null;
  const sentiment = normalizeSentiment(event.sentiment_true ?? event.sentiment ?? event.label);

  await pool.query(
    `
    INSERT INTO staging_reviews_labeled (review_id, movie_title, review_text, sentiment_true)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (review_id) DO UPDATE SET
      movie_title = EXCLUDED.movie_title,
      review_text = EXCLUDED.review_text,
      sentiment_true = EXCLUDED.sentiment_true,
      loaded_at = now()
    `,
    [reviewId, movieTitle, String(reviewText), sentiment],
  );

  return true;
}

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');

  const streamPath = path.resolve(config.streamPath);
  if (!fs.existsSync(streamPath)) {
    throw new Error(`Stream input file not found: ${streamPath}`);
  }

  const reader = readline.createInterface({
    input: fs.createReadStream(streamPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let index = 0;
  let count = 0;
  for await (const line of reader) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    index += 1;
    const event = JSON.parse(trimmed);
    if (await insertReview(pool, event, index)) {
      count += 1;
    }
  }

  console.log(`Stream ingestion complete: ${count} events`);
});
