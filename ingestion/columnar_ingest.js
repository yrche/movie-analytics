import fs from 'fs/promises';
import path from 'path';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();

function assertEqualColumnLengths(columns) {
  const lengths = Object.entries(columns).map(([name, values]) => {
    if (!Array.isArray(values)) {
      throw new Error(`Column ${name} must be an array`);
    }
    return values.length;
  });

  const [expectedLength = 0] = lengths;
  if (lengths.some(length => length !== expectedLength)) {
    throw new Error('Columnar input has columns with different lengths');
  }

  return expectedLength;
}

function rowsFromColumnarPayload(raw) {
  const columns = raw.columns ?? raw;
  if (!columns || typeof columns !== 'object' || Array.isArray(columns)) {
    throw new Error('Columnar input must be an object with column arrays');
  }

  const rowCount = assertEqualColumnLengths(columns);
  return Array.from({ length: rowCount }, (_, index) =>
    Object.fromEntries(Object.entries(columns).map(([name, values]) => [name, values[index]])),
  );
}

function normalizeGenres(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map(genre => (typeof genre === 'string' ? { name: genre } : genre));
}

async function upsertMovie(pool, movie) {
  const movieId = Number(movie.movie_id ?? movie.id);
  if (!Number.isInteger(movieId)) {
    throw new Error(`Columnar movie is missing integer movie_id/id: ${JSON.stringify(movie)}`);
  }

  if (!movie.title) {
    throw new Error(`Columnar movie ${movieId} is missing title`);
  }

  await pool.query(
    `
    INSERT INTO staging_movies (
      movie_id,
      title,
      release_date,
      vote_average,
      vote_count,
      genres,
      budget,
      revenue,
      overview,
      poster_path,
      popularity,
      raw_json,
      loaded_at
    )
    VALUES ($1, $2, $3::date, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12::jsonb, now())
    ON CONFLICT (movie_id) DO UPDATE SET
      title = EXCLUDED.title,
      release_date = EXCLUDED.release_date,
      vote_average = EXCLUDED.vote_average,
      vote_count = EXCLUDED.vote_count,
      genres = EXCLUDED.genres,
      budget = EXCLUDED.budget,
      revenue = EXCLUDED.revenue,
      overview = EXCLUDED.overview,
      poster_path = EXCLUDED.poster_path,
      popularity = EXCLUDED.popularity,
      raw_json = EXCLUDED.raw_json,
      loaded_at = now()
    `,
    [
      movieId,
      String(movie.title),
      movie.release_date ?? null,
      movie.vote_average ?? null,
      movie.vote_count ?? null,
      JSON.stringify(normalizeGenres(movie.genres)),
      movie.budget ?? null,
      movie.revenue ?? null,
      movie.overview ?? null,
      movie.poster_path ?? null,
      movie.popularity ?? null,
      JSON.stringify({ ...movie, source_format: 'columnar-json' }),
    ],
  );
}

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');

  const columnarPath = path.resolve(config.columnarPath);
  const raw = JSON.parse(await fs.readFile(columnarPath, 'utf8'));
  const movies = rowsFromColumnarPayload(raw);

  for (const movie of movies) {
    await upsertMovie(pool, movie);
  }

  console.log(`Columnar ingestion complete: ${movies.length} movies`);
});
