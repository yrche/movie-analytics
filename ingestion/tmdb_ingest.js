import axios from 'axios';
import { withPool } from '../lib/db.js';
import { getConfig, requireEnv } from '../lib/config.js';
import { runSqlFile } from '../lib/sql.js';

const config = getConfig();
const apiKey = requireEnv('TMDB_API_KEY');
const MOVIES_PER_PAGE = 20;
const TMDB_MAX_PAGE = 500;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseReleaseDate(value) {
  if (!value) {
    return null;
  }
  return value.slice(0, 10);
}

async function ensureSchema(pool) {
  await runSqlFile(pool, 'db/init/01_extensions.sql');
  await runSqlFile(pool, 'db/init/02_staging_schema.sql');
}

const client = axios.create({
  baseURL: config.tmdb.baseUrl,
  timeout: 30000,
});

async function tmdbGet(url, params, attempt = 1) {
  try {
    return await client.get(url, { params });
  } catch (error) {
    const status = error.response?.status;
    const retryAfter = Number(error.response?.headers?.['retry-after']);
    const canRetry = status === 429 || status >= 500;

    if (!canRetry || attempt >= 5) {
      throw error;
    }

    const waitMs = Number.isFinite(retryAfter)
      ? retryAfter * 1000
      : Math.min(30000, config.tmdb.delayMs * 2 ** attempt);
    console.warn(`TMDB request ${url} failed with ${status}; retrying in ${waitMs}ms`);
    await sleep(waitMs);
    return tmdbGet(url, params, attempt + 1);
  }
}

async function fetchGenreMap() {
  const response = await tmdbGet(
    '/genre/movie/list',
    {
      api_key: apiKey,
      language: config.tmdb.language,
    },
  );

  return new Map((response.data.genres ?? []).map(genre => [genre.id, genre.name]));
}

async function fetchDiscoverPage(page, extraParams = {}) {
  const response = await tmdbGet(
    '/discover/movie',
    {
      api_key: apiKey,
      include_adult: false,
      include_video: false,
      language: config.tmdb.language,
      page,
      sort_by: 'popularity.desc',
      ...extraParams,
    },
  );

  return {
    results: response.data.results ?? [],
    totalPages: Math.min(response.data.total_pages ?? 1, TMDB_MAX_PAGE),
  };
}

async function fetchMovieDetails(movieId) {
  const response = await tmdbGet(
    `/movie/${movieId}`,
    {
      api_key: apiKey,
      language: config.tmdb.language,
    },
  );

  return response.data;
}

function normalizeMovie(movie, genreMap, detail = null) {
  const source = detail ?? movie;
  const genres = Array.isArray(detail?.genres)
    ? detail.genres
    : (movie.genre_ids ?? []).map(id => ({ id, name: genreMap.get(id) ?? `Genre ${id}` }));

  return {
    id: source.id,
    title: source.title ?? movie.title ?? 'Untitled',
    release_date: source.release_date ?? movie.release_date ?? null,
    vote_average: source.vote_average ?? movie.vote_average ?? null,
    vote_count: source.vote_count ?? movie.vote_count ?? null,
    genres,
    budget: source.budget ?? null,
    revenue: source.revenue ?? null,
    overview: source.overview ?? movie.overview ?? null,
    poster_path: source.poster_path ?? movie.poster_path ?? null,
    popularity: source.popularity ?? movie.popularity ?? null,
    raw_json: {
      ...source,
      source_format: config.tmdb.includeDetails ? 'tmdb-detail' : 'tmdb-discover',
    },
  };
}

async function upsertMovie(pool, movie, genreMap) {
  const detail = config.tmdb.includeDetails ? await fetchMovieDetails(movie.id) : null;
  const normalized = normalizeMovie(movie, genreMap, detail);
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
      normalized.id,
      normalized.title,
      parseReleaseDate(normalized.release_date),
      normalized.vote_average,
      normalized.vote_count,
      JSON.stringify(normalized.genres),
      normalized.budget,
      normalized.revenue,
      normalized.overview,
      normalized.poster_path,
      normalized.popularity,
      JSON.stringify(normalized.raw_json),
    ],
  );
}

function getPageCount() {
  const targetPages = Math.ceil(config.tmdb.targetMovies / MOVIES_PER_PAGE);
  const requestedPages = Math.max(config.tmdb.pages ?? 0, targetPages);
  if (!Number.isInteger(requestedPages) || requestedPages < 1) {
    throw new Error('TMDB_PAGES/TMDB_TARGET_MOVIES resolved to an invalid page count');
  }

  return Math.min(requestedPages, TMDB_MAX_PAGE);
}

async function countTmdbMovies(pool) {
  const { rows } = await pool.query(
    `
    SELECT COUNT(*)::int AS tmdb_movie_count
    FROM staging_movies
    WHERE raw_json->>'source_format' IN ('tmdb-discover', 'tmdb-detail')
    `,
  );

  return rows[0]?.tmdb_movie_count ?? 0;
}

async function loadDiscoverPages(pool, genreMap, options) {
  const {
    label,
    pages,
    targetMovies,
    extraParams = {},
    pageOffset = 0,
  } = options;

  let processed = 0;
  for (let page = 1; page <= pages; page += 1) {
    if (await countTmdbMovies(pool) >= targetMovies) {
      break;
    }

    const { results: movies, totalPages } = await fetchDiscoverPage(page, extraParams);
    if (movies.length === 0) {
      break;
    }

    for (const movie of movies) {
      await upsertMovie(pool, movie, genreMap);
      processed += 1;

      if (config.tmdb.includeDetails) {
        await sleep(config.tmdb.delayMs);
      }
    }

    const uniqueCount = await countTmdbMovies(pool);
    console.log(`${label} page ${page + pageOffset}/${pages + pageOffset} loaded, processed rows: ${processed}, unique TMDB movies: ${uniqueCount}`);
    if (!config.tmdb.includeDetails) {
      await sleep(config.tmdb.delayMs);
    }

    if (page >= totalPages) {
      break;
    }
  }
}

async function backfillByReleaseYear(pool, genreMap, targetMovies) {
  const currentYear = new Date().getFullYear();
  const firstMovieYear = 1874;

  for (let year = currentYear; year >= firstMovieYear; year -= 1) {
    const uniqueCount = await countTmdbMovies(pool);
    if (uniqueCount >= targetMovies) {
      return uniqueCount;
    }

    console.log(`TMDB unique count is ${uniqueCount}/${targetMovies}; backfilling year ${year}`);
    await loadDiscoverPages(pool, genreMap, {
      label: `TMDB year ${year}`,
      pages: TMDB_MAX_PAGE,
      targetMovies,
      extraParams: {
        primary_release_year: year,
      },
    });
  }

  return countTmdbMovies(pool);
}

await withPool(async pool => {
  await ensureSchema(pool);

  if (!apiKey) {
    throw new Error('TMDB_API_KEY is required');
  }

  const genreMap = await fetchGenreMap();
  const pages = getPageCount();
  const targetMovies = config.tmdb.targetMovies;
  const existingTmdbMovies = await countTmdbMovies(pool);
  if (existingTmdbMovies === 0) {
    await loadDiscoverPages(pool, genreMap, {
      label: 'TMDB',
      pages,
      targetMovies,
    });
  } else {
    console.log(`Resuming TMDB ingestion from ${existingTmdbMovies} unique movies`);
  }

  let tmdbMovieCount = await countTmdbMovies(pool);
  if (tmdbMovieCount < targetMovies) {
    tmdbMovieCount = await backfillByReleaseYear(pool, genreMap, targetMovies);
  }

  if (tmdbMovieCount < targetMovies) {
    throw new Error(`TMDB ingestion produced ${tmdbMovieCount} unique movies, expected at least ${targetMovies}`);
  }

  console.log(`TMDB ingestion complete: ${tmdbMovieCount} unique TMDB movies`);
});
