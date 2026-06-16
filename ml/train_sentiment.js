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

await withPool(async pool => {
  const { rows } = await pool.query(
    `
    SELECT review_text, sentiment_true
    FROM staging_reviews_labeled
    WHERE sentiment_true IN ('positive', 'negative')
    ORDER BY loaded_at ASC
    `,
  );

  if (rows.length === 0) {
    throw new Error('No labeled reviews found in staging_reviews_labeled');
  }

  const classifier = new BayesClassifier();
  for (const row of rows) {
    classifier.addDocument(tokenize(row.review_text), String(row.sentiment_true).toLowerCase());
  }

  classifier.train();

  const modelPath = path.resolve(config.modelPath);
  await fs.mkdir(path.dirname(modelPath), { recursive: true });
  await fs.writeFile(modelPath, JSON.stringify(classifier, null, 2), 'utf8');

  console.log(`Sentiment model saved to ${modelPath}`);
});
