import fs from 'fs/promises';
import path from 'path';
import { withPool } from '../lib/db.js';
import { getConfig } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();

function normalizeMovies(raw) {
  if (Array.isArray(raw)) {
    return raw;
  }

  if (Array.isArray(raw.movies)) {
    return raw.movies;
  }

  throw new Error('JSON input must be an array or an object with a movies array');
}

function parseReleaseDate(value) {
  if (!value) {
    return null;
  }
  return String(value).slice(0, 10);
}

async function upsertMovie(pool, movie) {
  if (!movie.id && !movie.movie_id) {
    throw new Error('JSON movie is missing id/movie_id');
  }

  const movieId = Number(movie.id ?? movie.movie_id);
  const title = movie.title ?? movie.name;
  if (!title) {
    throw new Error(`JSON movie ${movieId} is missing title`);
  }

  const genres = Array.isArray(movie.genres)
    ? movie.genres.map(genre => (typeof genre === 'string' ? { name: genre } : genre))
    : [];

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
      title,
      parseReleaseDate(movie.release_date),
      movie.vote_average ?? null,
      movie.vote_count ?? null,
      JSON.stringify(genres),
      movie.budget ?? null,
      movie.revenue ?? null,
      movie.overview ?? null,
      movie.poster_path ?? null,
      movie.popularity ?? null,
      JSON.stringify(movie),
    ],
  );
}

await withPool(async pool => {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');

  const jsonPath = path.resolve(config.jsonPath);
  const raw = await fs.readFile(jsonPath, 'utf8');
  const movies = normalizeMovies(JSON.parse(raw));

  for (const movie of movies) {
    await upsertMovie(pool, movie);
  }

  console.log(`JSON ingestion complete: ${movies.length} movies`);
});
