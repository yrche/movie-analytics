CREATE TABLE IF NOT EXISTS dim_movies (
  movie_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  genre TEXT NOT NULL,
  release_year SMALLINT,
  vote_average NUMERIC(4,2),
  budget BIGINT,
  revenue BIGINT,
  loaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fact_reviews (
  review_id TEXT PRIMARY KEY,
  movie_id INTEGER NOT NULL REFERENCES dim_movies(movie_id) ON DELETE CASCADE,
  review_text TEXT NOT NULL,
  source TEXT NOT NULL,
  sentiment_score NUMERIC(6,4),
  sentiment_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dim_movies_title_trgm
  ON dim_movies USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_fact_reviews_movie_id
  ON fact_reviews(movie_id);

CREATE INDEX IF NOT EXISTS idx_fact_reviews_sentiment_label
  ON fact_reviews(sentiment_label);
