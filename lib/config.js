import dotenv from 'dotenv';

dotenv.config();

const truthy = value => /^(1|true|yes|on)$/i.test(String(value ?? ''));

export function getConfig() {
  return {
    port: Number(process.env.PORT ?? 3000),
    db: {
      host: process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 5432),
      user: process.env.DB_USER ?? 'movieapp',
      password: process.env.DB_PASSWORD ?? '',
      name: process.env.DB_NAME ?? 'movies',
      ssl: truthy(process.env.DB_SSL),
    },
    tmdb: {
      apiKey: process.env.TMDB_API_KEY ?? '',
      baseUrl: process.env.TMDB_BASE_URL ?? 'https://api.themoviedb.org/3',
      language: process.env.TMDB_LANGUAGE ?? 'en-US',
      targetMovies: Number(process.env.TMDB_TARGET_MOVIES ?? 10000),
      pages: process.env.TMDB_PAGES ? Number(process.env.TMDB_PAGES) : null,
      delayMs: Number(process.env.TMDB_DELAY_MS ?? 150),
      includeDetails: truthy(process.env.TMDB_INCLUDE_DETAILS),
    },
    csvPath: process.env.CSV_PATH ?? 'data/raw_csv/imdb_reviews.csv',
    jsonPath: process.env.JSON_PATH ?? 'data/raw_json/movies.json',
    columnarPath: process.env.COLUMNAR_PATH ?? 'data/raw_columnar/movies.columnar.json',
    streamPath: process.env.STREAM_PATH ?? 'data/raw_stream/reviews.ndjson',
    pdfDir: process.env.PDF_DIR ?? 'data/raw_pdf',
    modelPath: process.env.ML_MODEL_PATH ?? 'ml/model/sentiment-model.json',
  };
}

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
