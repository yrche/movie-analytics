import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import pdfParse from 'pdf-parse';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();

function deriveMovieTitle(fileName) {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function walk(dir) {
  const items = await fs.readdir(dir, { withFileTypes: true });
  const files = [];

  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (item.name.toLowerCase().endsWith('.pdf')) {
      files.push(fullPath);
    }
  }

  return files;
}

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');

  const pdfDir = path.resolve(config.pdfDir);
  const files = await walk(pdfDir).catch(() => []);

  if (files.length === 0) {
    console.log(`No PDFs found in ${pdfDir}`);
    return;
  }

  let count = 0;
  for (const file of files) {
    const buffer = await fs.readFile(file);
    const parsed = await pdfParse(buffer);
    const reviewText = String(parsed.text ?? '').trim();

    if (!reviewText) {
      continue;
    }

    const reviewId = crypto.createHash('sha1').update(file).digest('hex');
    const movieTitle = deriveMovieTitle(path.basename(file));

    await pool.query(
      `
      INSERT INTO staging_reviews_pdf (review_id, movie_title, review_text, source_file)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (review_id) DO UPDATE SET
        movie_title = EXCLUDED.movie_title,
        review_text = EXCLUDED.review_text,
        source_file = EXCLUDED.source_file,
        loaded_at = now()
      `,
      [reviewId, movieTitle, reviewText, file],
    );

    count += 1;
  }

  console.log(`PDF ingestion complete: ${count} files`);
});
