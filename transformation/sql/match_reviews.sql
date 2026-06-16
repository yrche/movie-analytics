DELETE FROM fact_reviews
WHERE source IN ('pdf', 'csv');

INSERT INTO fact_reviews (
  review_id,
  movie_id,
  review_text,
  source,
  sentiment_score,
  sentiment_label,
  created_at
)
SELECT
  r.review_id,
  dm.movie_id,
  r.review_text,
  'pdf' AS source,
  NULL AS sentiment_score,
  NULL AS sentiment_label,
  now()
FROM staging_reviews_pdf r
JOIN LATERAL (
  SELECT movie_id
  FROM dim_movies
  WHERE similarity(lower(title), lower(r.movie_title)) >= 0.3
  ORDER BY similarity(lower(title), lower(r.movie_title)) DESC
  LIMIT 1
) dm ON true
ON CONFLICT (review_id) DO UPDATE SET
  movie_id = EXCLUDED.movie_id,
  review_text = EXCLUDED.review_text,
  source = EXCLUDED.source,
  created_at = now();

INSERT INTO fact_reviews (
  review_id,
  movie_id,
  review_text,
  source,
  sentiment_score,
  sentiment_label,
  created_at
)
SELECT
  r.review_id,
  dm.movie_id,
  r.review_text,
  'csv' AS source,
  CASE
    WHEN r.sentiment_true = 'positive' THEN 1
    WHEN r.sentiment_true = 'negative' THEN 0
    ELSE NULL
  END AS sentiment_score,
  NULLIF(r.sentiment_true, 'unknown') AS sentiment_label,
  now()
FROM staging_reviews_labeled r
JOIN LATERAL (
  SELECT movie_id
  FROM dim_movies
  WHERE r.movie_title IS NOT NULL
    AND similarity(lower(title), lower(r.movie_title)) >= 0.3
  ORDER BY similarity(lower(title), lower(r.movie_title)) DESC
  LIMIT 1
) dm ON true
ON CONFLICT (review_id) DO UPDATE SET
  movie_id = EXCLUDED.movie_id,
  review_text = EXCLUDED.review_text,
  source = EXCLUDED.source,
  sentiment_score = EXCLUDED.sentiment_score,
  sentiment_label = EXCLUDED.sentiment_label,
  created_at = now();
