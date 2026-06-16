INSERT INTO dim_movies (movie_id, title, genre, release_year, vote_average, budget, revenue, loaded_at)
SELECT
  s.movie_id,
  s.title,
  COALESCE(
    NULLIF(
      string_agg(DISTINCT genre_item->>'name', ' | ') FILTER (WHERE genre_item->>'name' IS NOT NULL),
      ''
    ),
    'Unknown'
  ) AS genre,
  EXTRACT(YEAR FROM s.release_date)::smallint AS release_year,
  s.vote_average,
  s.budget,
  s.revenue,
  now()
FROM staging_movies s
LEFT JOIN LATERAL jsonb_array_elements(COALESCE(s.genres, '[]'::jsonb)) AS genre_item ON true
GROUP BY s.movie_id, s.title, s.release_date, s.vote_average, s.budget, s.revenue
ON CONFLICT (movie_id) DO UPDATE SET
  title = EXCLUDED.title,
  genre = EXCLUDED.genre,
  release_year = EXCLUDED.release_year,
  vote_average = EXCLUDED.vote_average,
  budget = EXCLUDED.budget,
  revenue = EXCLUDED.revenue,
  loaded_at = now();
