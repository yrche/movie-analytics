import { spawn } from 'child_process';
import { createPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';

const useTmdb = process.argv.includes('--tmdb');

const movieIngestionSteps = useTmdb
  ? [['ingest:tmdb', ['node', 'ingestion/tmdb_ingest.js']]]
  : [
      ['ingest:json', ['node', 'ingestion/json_ingest.js']],
      ['ingest:columnar', ['node', 'ingestion/columnar_ingest.js']],
    ];

const steps = [
  ...movieIngestionSteps,
  ['ingest:csv', ['node', 'ingestion/csv_ingest.js']],
  ['ingest:stream', ['node', 'ingestion/stream_ingest.js']],
  ['ingest:pdf', ['node', 'ingestion/pdf_ingest.js']],
  ['transform', ['node', 'transformation/run_transform.js']],
  ['train:sentiment', ['node', 'ml/train_sentiment.js']],
  ['apply:sentiment', ['node', 'ml/apply_sentiment.js']],
  ['transform:refresh', ['node', 'transformation/run_transform.js']],
];

async function checkDatabase() {
  const config = getConfig();
  const pool = createPool();

  try {
    await pool.query('SELECT 1');
  } catch (error) {
    console.error(
      [
        `Database is not reachable at ${config.db.host}:${config.db.port}/${config.db.name}.`,
        'Start PostgreSQL first:',
        '  npm run db:up',
        'Then rerun:',
        useTmdb ? '  npm run pipeline:tmdb' : '  npm run pipeline',
        '',
        `Original error: ${error.code ?? error.message}`,
      ].join('\n'),
    );
    process.exit(1);
  } finally {
    await pool.end();
  }
}

function runStep([name, command]) {
  return new Promise((resolve, reject) => {
    console.log(`\n==> ${name}`);
    const child = spawn(command[0], command.slice(1), { stdio: 'inherit' });
    child.on('exit', code => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${name} failed with exit code ${code}`));
      }
    });
  });
}

await checkDatabase();

for (const step of steps) {
  await runStep(step);
}

console.log('\nPipeline complete');
