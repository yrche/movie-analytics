DROP MATERIALIZED VIEW IF EXISTS mv_pipeline_summary;

DROP MATERIALIZED VIEW IF EXISTS mv_budget_rating_scatter;
DROP MATERIALIZED VIEW IF EXISTS mv_genre_decade_rating_pivot;
DROP MATERIALIZED VIEW IF EXISTS mv_genre_sentiment_stats;
DROP MATERIALIZED VIEW IF EXISTS mv_genre_rating_stats;

DROP MATERIALIZED VIEW IF EXISTS mv_genre_stats;
CREATE MATERIALIZED VIEW mv_genre_stats AS
SELECT
  genre,
  release_year,
  ROUND(AVG(vote_average)::numeric, 2) AS avg_vote_average,
  COUNT(*)::bigint AS movie_count
FROM dim_movies
GROUP BY genre, release_year;

CREATE MATERIALIZED VIEW mv_genre_rating_stats AS
SELECT
  genre_name AS genre,
  ROUND(AVG(vote_average)::numeric, 2) AS avg_vote_average,
  COUNT(DISTINCT movie_id)::bigint AS movie_count
FROM dim_movies
CROSS JOIN LATERAL regexp_split_to_table(genre, '\s+\|\s+') AS genre_name
GROUP BY genre_name;

DROP MATERIALIZED VIEW IF EXISTS mv_movie_sentiment_summary;
CREATE MATERIALIZED VIEW mv_movie_sentiment_summary AS
SELECT
  movie_id,
  ROUND(AVG(CASE WHEN sentiment_label = 'positive' THEN 1 ELSE 0 END)::numeric, 4) AS positive_share,
  ROUND(AVG(CASE WHEN sentiment_label = 'negative' THEN 1 ELSE 0 END)::numeric, 4) AS negative_share,
  ROUND(AVG(COALESCE(sentiment_score, 0))::numeric, 4) AS avg_sentiment_score,
  COUNT(*)::bigint AS review_count
FROM fact_reviews
GROUP BY movie_id;

CREATE MATERIALIZED VIEW mv_genre_sentiment_stats AS
SELECT
  genre_name AS genre,
  ROUND(AVG(CASE WHEN fr.sentiment_label = 'positive' THEN 1 ELSE 0 END)::numeric, 4) AS positive_share,
  ROUND(AVG(CASE WHEN fr.sentiment_label = 'negative' THEN 1 ELSE 0 END)::numeric, 4) AS negative_share,
  ROUND(AVG(CASE WHEN fr.sentiment_label = 'neutral' OR fr.sentiment_label IS NULL THEN 1 ELSE 0 END)::numeric, 4) AS neutral_share,
  COUNT(fr.review_id)::bigint AS review_count
FROM dim_movies dm
CROSS JOIN LATERAL regexp_split_to_table(dm.genre, '\s+\|\s+') AS genre_name
LEFT JOIN fact_reviews fr ON fr.movie_id = dm.movie_id
GROUP BY genre_name;

DROP MATERIALIZED VIEW IF EXISTS mv_yearly_trends;
CREATE MATERIALIZED VIEW mv_yearly_trends AS
SELECT
  dm.release_year AS year,
  COUNT(DISTINCT dm.movie_id)::bigint AS movie_count,
  ROUND(AVG(dm.vote_average)::numeric, 2) AS avg_vote_average,
  ROUND(AVG(COALESCE(fr.sentiment_score, 0))::numeric, 4) AS avg_sentiment_score
FROM dim_movies dm
LEFT JOIN fact_reviews fr ON fr.movie_id = dm.movie_id
GROUP BY dm.release_year;

DROP MATERIALIZED VIEW IF EXISTS mv_genre_year_pivot;
CREATE MATERIALIZED VIEW mv_genre_year_pivot AS
SELECT
  release_year,
  COUNT(*) FILTER (WHERE genre ILIKE '%Action%')::bigint AS action_movies,
  COUNT(*) FILTER (WHERE genre ILIKE '%Comedy%')::bigint AS comedy_movies,
  COUNT(*) FILTER (WHERE genre ILIKE '%Crime%')::bigint AS crime_movies,
  COUNT(*) FILTER (WHERE genre ILIKE '%Drama%')::bigint AS drama_movies,
  COUNT(*) FILTER (WHERE genre ILIKE '%Romance%')::bigint AS romance_movies,
  COUNT(*) FILTER (WHERE genre ILIKE '%Science Fiction%')::bigint AS science_fiction_movies,
  COUNT(*)::bigint AS total_movies,
  ROUND(AVG(vote_average)::numeric, 2) AS avg_vote_average
FROM dim_movies
WHERE release_year IS NOT NULL
GROUP BY release_year;

CREATE MATERIALIZED VIEW mv_genre_decade_rating_pivot AS
SELECT
  genre_name AS genre,
  ROUND(AVG(vote_average) FILTER (WHERE release_year < 1970)::numeric, 2) AS before_1970,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 1970 AND 1979)::numeric, 2) AS y1970s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 1980 AND 1989)::numeric, 2) AS y1980s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 1990 AND 1999)::numeric, 2) AS y1990s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 2000 AND 2009)::numeric, 2) AS y2000s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 2010 AND 2019)::numeric, 2) AS y2010s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year BETWEEN 2020 AND 2029)::numeric, 2) AS y2020s,
  ROUND(AVG(vote_average) FILTER (WHERE release_year >= 2030)::numeric, 2) AS y2030s,
  COUNT(DISTINCT movie_id)::bigint AS movie_count
FROM dim_movies
CROSS JOIN LATERAL regexp_split_to_table(genre, '\s+\|\s+') AS genre_name
WHERE release_year IS NOT NULL
GROUP BY genre_name;

CREATE MATERIALIZED VIEW mv_budget_rating_scatter AS
SELECT
  dm.movie_id,
  dm.title,
  dm.genre,
  dm.release_year,
  dm.budget,
  dm.vote_average,
  CASE
    WHEN ms.positive_share >= 0.55 THEN 'positive'
    WHEN ms.negative_share >= 0.55 THEN 'negative'
    WHEN ms.review_count > 0 THEN 'neutral'
    ELSE 'unreviewed'
  END AS sentiment_label
FROM dim_movies dm
LEFT JOIN mv_movie_sentiment_summary ms ON ms.movie_id = dm.movie_id
WHERE dm.budget IS NOT NULL
  AND dm.budget > 0
  AND dm.vote_average IS NOT NULL;

CREATE MATERIALIZED VIEW mv_pipeline_summary AS
SELECT 'staging_movies' AS dataset, 'ingestion' AS layer, COUNT(*)::bigint AS row_count FROM staging_movies
UNION ALL
SELECT 'staging_reviews_labeled', 'ingestion', COUNT(*)::bigint FROM staging_reviews_labeled
UNION ALL
SELECT 'staging_reviews_pdf', 'ingestion', COUNT(*)::bigint FROM staging_reviews_pdf
UNION ALL
SELECT 'dim_movies', 'transformation', COUNT(*)::bigint FROM dim_movies
UNION ALL
SELECT 'fact_reviews', 'transformation', COUNT(*)::bigint FROM fact_reviews
UNION ALL
SELECT 'mv_genre_stats', 'serving', COUNT(*)::bigint FROM mv_genre_stats
UNION ALL
SELECT 'mv_genre_rating_stats', 'serving', COUNT(*)::bigint FROM mv_genre_rating_stats
UNION ALL
SELECT 'mv_genre_sentiment_stats', 'serving', COUNT(*)::bigint FROM mv_genre_sentiment_stats
UNION ALL
SELECT 'mv_movie_sentiment_summary', 'serving', COUNT(*)::bigint FROM mv_movie_sentiment_summary
UNION ALL
SELECT 'mv_genre_year_pivot', 'serving', COUNT(*)::bigint FROM mv_genre_year_pivot
UNION ALL
SELECT 'mv_genre_decade_rating_pivot', 'serving', COUNT(*)::bigint FROM mv_genre_decade_rating_pivot
UNION ALL
SELECT 'mv_budget_rating_scatter', 'serving', COUNT(*)::bigint FROM mv_budget_rating_scatter
UNION ALL
SELECT 'mv_yearly_trends', 'serving', COUNT(*)::bigint FROM mv_yearly_trends;
