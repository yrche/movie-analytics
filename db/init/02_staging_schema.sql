CREATE TABLE IF NOT EXISTS staging_movies (
  movie_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  release_date DATE,
  vote_average NUMERIC(4,2),
  vote_count INTEGER,
  genres JSONB,
  budget BIGINT,
  revenue BIGINT,
  overview TEXT,
  poster_path TEXT,
  popularity NUMERIC(10,2),
  raw_json JSONB NOT NULL,
  loaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS vote_count INTEGER;
ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS budget BIGINT;
ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS revenue BIGINT;
ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS overview TEXT;
ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS poster_path TEXT;
ALTER TABLE staging_movies ADD COLUMN IF NOT EXISTS popularity NUMERIC(10,2);

CREATE TABLE IF NOT EXISTS staging_reviews_labeled (
  review_id TEXT PRIMARY KEY,
  movie_title TEXT,
  review_text TEXT NOT NULL,
  sentiment_true TEXT NOT NULL,
  loaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE staging_reviews_labeled ADD COLUMN IF NOT EXISTS movie_title TEXT;

CREATE TABLE IF NOT EXISTS staging_reviews_pdf (
  review_id TEXT PRIMARY KEY,
  movie_title TEXT NOT NULL,
  review_text TEXT NOT NULL,
  source_file TEXT NOT NULL,
  loaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_staging_movies_title_trgm
  ON staging_movies USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_staging_reviews_pdf_title_trgm
  ON staging_reviews_pdf USING gin (movie_title gin_trgm_ops);
