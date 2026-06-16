import fs from 'fs/promises';
import path from 'path';
import natural from 'natural';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';

const { BayesClassifier, WordTokenizer } = natural;
const tokenizer = new WordTokenizer();
const config = getConfig();

function tokenize(text) {
  return tokenizer
    .tokenize(String(text ?? '').toLowerCase())
    .map(token => token.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .join(' ');
}

function scoreLabel(classifications) {
  const [top = { label: 'neutral', value: 0 }] = classifications;
  const score = Number(top.value ?? 0);
  return {
    label: String(top.label ?? 'neutral'),
    score,
  };
}

await withPool(async pool => {
  const modelPath = path.resolve(config.modelPath);
  const modelRaw = await fs.readFile(modelPath, 'utf8');
  const classifier = BayesClassifier.restore(JSON.parse(modelRaw));

  const { rows } = await pool.query(
    `SELECT review_id, review_text
     FROM fact_reviews
     WHERE sentiment_label IS NULL OR sentiment_score IS NULL
     ORDER BY created_at ASC`,
  );

  if (rows.length === 0) {
    console.log('No reviews to score');
    process.exit(0);
  }

  for (const row of rows) {
    const classifications = classifier.getClassifications(tokenize(row.review_text));
    const { label, score } = scoreLabel(classifications);

    await pool.query(
      `UPDATE fact_reviews
       SET sentiment_label = $2,
           sentiment_score = $3
       WHERE review_id = $1`,
      [row.review_id, label, score],
    );
  }

  console.log(`Scored ${rows.length} reviews`);
});
