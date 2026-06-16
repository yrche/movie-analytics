# Movie Analytics Pipeline

End-to-end analytics project for movie data: multi-format ingestion, PostgreSQL warehouse transformations, serving queries, an Express API, a React dashboard, and a simple machine learning sentiment model.

## Requirement coverage

1. Data ingestion layer
   - Flat files: `ingestion/csv_ingest.js` loads labeled review CSV files from `data/raw_csv/`.
   - JSON files: `ingestion/json_ingest.js` loads movie JSON from `data/raw_json/`.
   - Columnar files: `ingestion/columnar_ingest.js` loads column-oriented movie data from `data/raw_columnar/movies.columnar.json`.
   - Data stream: `ingestion/stream_ingest.js` consumes NDJSON review events from `data/raw_stream/reviews.ndjson`.
   - PDF documents: `ingestion/pdf_ingest.js` parses text reviews from `data/raw_pdf/`.
   - API source: `ingestion/tmdb_ingest.js` optionally loads TMDB data when `TMDB_API_KEY` is configured.

2. Data transformation layer
   - PostgreSQL is used as the SQL database and local analytical warehouse.
   - Staging tables live in `db/init/02_staging_schema.sql`.
   - Dimension and fact tables live in `db/init/03_dim_fact_schema.sql`.
   - ELT SQL jobs in `transformation/sql/` clean movies and match reviews to movies.

3. Data serving layer
   - Materialized warehouse views live in `db/init/04_materialized_views.sql`.
   - Express routes under `server/routes/` expose output queries for charts, fixed tables, pipeline status, and a genre/year pivot table.
   - The React dashboard in `dashboard/` renders yearly trends, genre ratings, stacked sentiment by genre, genre distribution, top-10 tables, a genre-by-decade pivot table, and a budget-vs-rating scatter plot.

4. Machine learning extension
   - `ml/train_sentiment.js` trains a Naive Bayes sentiment classifier on labeled reviews.
   - `ml/apply_sentiment.js` applies the model to unscored reviews and writes sentiment labels/scores back to `fact_reviews`.

## Setup

1. Copy `.env.example` to `.env` and fill in optional secrets such as `TMDB_API_KEY`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the local PostgreSQL database:
   ```bash
   npm run db:up
   ```
4. Bootstrap the database:
   ```bash
   npm run db:bootstrap
   ```
5. Optionally load external data:
   ```bash
   npm run ingest:tmdb
   npm run ingest:json
   npm run ingest:columnar
   npm run ingest:csv
   npm run ingest:stream
   npm run ingest:pdf
   ```
6. Run transformations and sentiment jobs:
   ```bash
   npm run transform
   npm run train:sentiment
   npm run apply:sentiment
   ```
7. Or run the complete local pipeline:
   ```bash
   npm run pipeline
   ```
8. Run the TMDB-backed pipeline for a larger dataset:
   ```bash
   TMDB_TARGET_MOVIES=100000 npm run pipeline:tmdb
   ```
   TMDB returns 20 movies per page and caps one discover query at 500 pages. For targets above 10,000, the loader partitions requests by release year and keeps loading until it reaches the requested number of unique movies. Keep `TMDB_INCLUDE_DETAILS=false` for fast bulk loading; set it to `true` only if you need per-movie budget/revenue detail calls.
9. Run the API:
   ```bash
   npm run dev:api
   ```
10. Run the dashboard:
   ```bash
   npm --workspace dashboard run dev
   ```

For the full Docker stack:

```bash
docker compose up --build
```

The default local setup uses demo data (`SEED_DEMO_DATA=true`) so the API and dashboard are usable on a fresh database.

## Project layout

- `ingestion/` - TMDB, JSON, columnar JSON, CSV, NDJSON stream, and PDF loaders
- `transformation/` - SQL transforms and runner for warehouse tables/views
- `ml/` - sentiment training and scoring
- `server/` - Express API serving warehouse queries
- `dashboard/` - React dashboard with charts, fixed tables, and a pivot table
