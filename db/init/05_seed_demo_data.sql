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
VALUES
  (
    155,
    'The Dark Knight',
    '2008-07-18',
    8.5,
    33000,
    '[{"id": 18, "name": "Drama"}, {"id": 28, "name": "Action"}, {"id": 80, "name": "Crime"}]'::jsonb,
    185000000,
    1004558444,
    'Batman faces a criminal mastermind in Gotham City.',
    '/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    120.5,
    '{"source": "demo"}'::jsonb,
    now()
  ),
  (
    27205,
    'Inception',
    '2010-07-16',
    8.4,
    36000,
    '[{"id": 28, "name": "Action"}, {"id": 878, "name": "Science Fiction"}, {"id": 12, "name": "Adventure"}]'::jsonb,
    160000000,
    839030630,
    'A thief enters dreams to steal and plant ideas.',
    '/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
    115.2,
    '{"source": "demo"}'::jsonb,
    now()
  ),
  (
    550,
    'Fight Club',
    '1999-10-15',
    8.4,
    29000,
    '[{"id": 18, "name": "Drama"}]'::jsonb,
    63000000,
    101209702,
    'An office worker forms an underground fight club.',
    '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg',
    82.7,
    '{"source": "demo"}'::jsonb,
    now()
  ),
  (
    603,
    'The Matrix',
    '1999-03-31',
    8.2,
    26000,
    '[{"id": 28, "name": "Action"}, {"id": 878, "name": "Science Fiction"}]'::jsonb,
    63000000,
    463517383,
    'A hacker discovers the simulated nature of reality.',
    '/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    91.4,
    '{"source": "demo"}'::jsonb,
    now()
  )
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
  loaded_at = now();

INSERT INTO staging_reviews_labeled (
  review_id,
  movie_title,
  review_text,
  sentiment_true,
  loaded_at
)
VALUES
  (
    'demo-review-0001',
    'The Dark Knight',
    'A tense, beautifully acted thriller with memorable scenes and excellent pacing.',
    'positive',
    now()
  ),
  (
    'demo-review-0002',
    'The Dark Knight',
    'The movie is far too long and some scenes feel grim just for effect.',
    'negative',
    now()
  ),
  (
    'demo-review-0003',
    'Inception',
    'A clever and exciting film with a strong emotional payoff.',
    'positive',
    now()
  ),
  (
    'demo-review-0004',
    'Inception',
    'The story is confusing and the exposition becomes tiring.',
    'negative',
    now()
  ),
  (
    'demo-review-0005',
    'Fight Club',
    'Dark, sharp and unforgettable with a distinctive style.',
    'positive',
    now()
  ),
  (
    'demo-review-0006',
    'Fight Club',
    'The tone is unpleasant and the characters are hard to care about.',
    'negative',
    now()
  ),
  (
    'demo-review-0007',
    'The Matrix',
    'Inventive action and a fascinating science fiction premise.',
    'positive',
    now()
  ),
  (
    'demo-review-0008',
    'The Matrix',
    'Some dialogue feels stiff and the middle section slows down.',
    'negative',
    now()
  )
ON CONFLICT (review_id) DO UPDATE SET
  movie_title = EXCLUDED.movie_title,
  review_text = EXCLUDED.review_text,
  sentiment_true = EXCLUDED.sentiment_true,
  loaded_at = now();
