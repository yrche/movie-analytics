import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();

function findValue(row, candidates) {
  for (const candidate of candidates) {
    if (row[candidate] !== undefined && row[candidate] !== '') {
      return row[candidate];
    }
  }
  return '';
}

function insertRows(pool, rows) {
  if (rows.length === 0) {
    return Promise.resolve();
  }

  const values = [];
  const placeholders = rows
    .map((row, index) => {
      const offset = index * 4;
      values.push(row.review_id, row.movie_title, row.review_text, row.sentiment_true);
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`;
    })
    .join(', ');

  return pool.query(
    `
    INSERT INTO staging_reviews_labeled (review_id, movie_title, review_text, sentiment_true)
    VALUES ${placeholders}
    ON CONFLICT (review_id) DO UPDATE SET
      movie_title = EXCLUDED.movie_title,
      review_text = EXCLUDED.review_text,
      sentiment_true = EXCLUDED.sentiment_true,
      loaded_at = now()
    `,
    values,
  );
}

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');

  const csvPath = path.resolve(config.csvPath);
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found: ${csvPath}`);
  }

  let count = 0;
  let batch = [];
  let rowIndex = 0;

  const stream = fs.createReadStream(csvPath).pipe(csv());
  for await (const row of stream) {
    if (!row) {
      continue;
    }

    rowIndex += 1;
    const reviewText = findValue(row, ['review_text', 'review', 'text', 'sentence']);
    const sentiment = findValue(row, ['sentiment_true', 'sentiment', 'label', 'polarity']);
    const movieTitle = findValue(row, ['movie_title', 'title', 'movie', 'film']);

    if (!reviewText) {
      continue;
    }

    batch.push({
      review_id: `csv-${String(rowIndex).padStart(8, '0')}`,
      movie_title: movieTitle ? String(movieTitle) : null,
      review_text: String(reviewText),
      sentiment_true: String(sentiment || 'unknown').toLowerCase(),
    });

    if (batch.length >= 500) {
      const rows = batch;
      batch = [];
      await insertRows(pool, rows);
      count += rows.length;
    }
  }

  await insertRows(pool, batch);
  count += batch.length;

  console.log(`CSV ingestion complete: ${count} rows`);
});
