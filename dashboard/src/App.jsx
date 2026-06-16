import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

const SENTIMENT_COLORS = {
  positive: '#22c55e',
  negative: '#ef4444',
  neutral: '#f59e0b',
  unreviewed: '#94a3b8',
};

const PIE_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#ef4444', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

async function fetchJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

function toNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

function pct(value) {
  const number = toNumber(value);
  return number === null ? 0 : Math.round(number * 1000) / 10;
}

function formatCell(value) {
  return value === null || value === undefined ? '-' : value;
}

export default function App() {
  const [yearlyTrends, setYearlyTrends] = useState([]);
  const [genreRatings, setGenreRatings] = useState([]);
  const [genreSentiment, setGenreSentiment] = useState([]);
  const [topMovies, setTopMovies] = useState([]);
  const [topPositive, setTopPositive] = useState([]);
  const [genrePivot, setGenrePivot] = useState([]);
  const [budgetRating, setBudgetRating] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchJson('/api/yearly-trends'),
      fetchJson('/api/genre-ratings'),
      fetchJson('/api/genre-sentiment'),
      fetchJson('/api/top-movies'),
      fetchJson('/api/top-positive'),
      fetchJson('/api/genre-pivot'),
      fetchJson('/api/budget-rating'),
    ])
      .then(([yearly, ratings, sentiment, topRated, topSentiment, pivot, scatter]) => {
        setYearlyTrends(yearly);
        setGenreRatings(ratings);
        setGenreSentiment(sentiment);
        setTopMovies(topRated);
        setTopPositive(topSentiment);
        setGenrePivot(pivot);
        setBudgetRating(scatter);
        setError('');
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const yearlyChartData = useMemo(
    () =>
      yearlyTrends
        .filter(row => row.year)
        .map(row => ({
          year: row.year,
          avg_vote_average: toNumber(row.avg_vote_average),
          avg_sentiment_score: toNumber(row.avg_sentiment_score),
        })),
    [yearlyTrends],
  );

  const genreRatingData = useMemo(
    () =>
      genreRatings.slice(0, 12).map(row => ({
        genre: row.genre,
        avg_vote_average: toNumber(row.avg_vote_average),
        movie_count: toNumber(row.movie_count),
      })),
    [genreRatings],
  );

  const sentimentData = useMemo(
    () =>
      genreSentiment.slice(0, 12).map(row => ({
        genre: row.genre,
        positive: pct(row.positive_share),
        negative: pct(row.negative_share),
        neutral: pct(row.neutral_share),
      })),
    [genreSentiment],
  );

  const genreDistributionData = useMemo(
    () =>
      genreRatings.slice(0, 10).map(row => ({
        name: row.genre,
        value: toNumber(row.movie_count) ?? 0,
      })),
    [genreRatings],
  );

  const scatterData = useMemo(
    () =>
      budgetRating.map(row => ({
        ...row,
        budget_millions: Math.round((Number(row.budget) / 1000000) * 10) / 10,
        vote_average: toNumber(row.vote_average),
      })),
    [budgetRating],
  );

  return (
    <main className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Movie Analytics Pipeline</p>
          <h1>TMDB analytics dashboard</h1>
          <p className="subtle">API base: {API_BASE_URL}</p>
        </div>
        {error ? <p className="error">{error}</p> : null}
      </header>

      {loading ? <p className="status">Loading analytics...</p> : null}

      <section className="grid">
        <article className="card chart-card">
          <h2>Yearly rating and sentiment</h2>
          {yearlyChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={yearlyChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="year" minTickGap={24} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="avg_vote_average" stroke="#2563eb" name="Avg rating" dot={false} />
                <Line type="monotone" dataKey="avg_sentiment_score" stroke="#16a34a" name="Avg sentiment" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No yearly trend data yet.</p>
          )}
        </article>

        <article className="card chart-card">
          <h2>Genre rating</h2>
          {genreRatingData.length > 0 ? (
            <ResponsiveContainer width="100%" height={360}>
              <BarChart data={genreRatingData} layout="vertical" margin={{ left: 88 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 10]} />
                <YAxis type="category" dataKey="genre" width={120} />
                <Tooltip />
                <Bar dataKey="avg_vote_average" fill="#2563eb" name="Avg rating" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No genre rating data yet.</p>
          )}
        </article>
      </section>

      <section className="grid">
        <article className="card chart-card">
          <h2>Genre sentiment</h2>
          {sentimentData.length > 0 ? (
            <ResponsiveContainer width="100%" height={360}>
              <BarChart data={sentimentData} layout="vertical" margin={{ left: 88 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 100]} />
                <YAxis type="category" dataKey="genre" width={120} />
                <Tooltip />
                <Legend />
                <Bar dataKey="positive" stackId="sentiment" fill={SENTIMENT_COLORS.positive} name="Positive %" />
                <Bar dataKey="negative" stackId="sentiment" fill={SENTIMENT_COLORS.negative} name="Negative %" />
                <Bar dataKey="neutral" stackId="sentiment" fill={SENTIMENT_COLORS.neutral} name="Neutral %" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No genre sentiment data yet.</p>
          )}
        </article>

        <article className="card chart-card">
          <h2>Movie count by genre</h2>
          {genreDistributionData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={genreDistributionData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={68}
                  outerRadius={118}
                  paddingAngle={1}
                >
                  {genreDistributionData.map((entry, index) => (
                    <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No genre distribution data yet.</p>
          )}
        </article>
      </section>

      <section className="grid">
        <MovieTable title="Top-10 movies by rating" rows={topMovies} valueColumn="vote_average" valueLabel="Rating" />
        <MovieTable title="Top-10 movies by positive sentiment" rows={topPositive} valueColumn="positive_share" valueLabel="Positive" percent />
      </section>

      <section className="grid single">
        <article className="card table-card">
          <h2>Genre x decade rating pivot</h2>
          {genrePivot.length > 0 ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Genre</th>
                    <th>&lt;1970</th>
                    <th>1970s</th>
                    <th>1980s</th>
                    <th>1990s</th>
                    <th>2000s</th>
                    <th>2010s</th>
                    <th>2020s</th>
                    <th>2030s</th>
                    <th>Movies</th>
                  </tr>
                </thead>
                <tbody>
                  {genrePivot.map(row => (
                    <tr key={row.genre}>
                      <td>{row.genre}</td>
                      <td>{formatCell(row.before_1970)}</td>
                      <td>{formatCell(row.y1970s)}</td>
                      <td>{formatCell(row.y1980s)}</td>
                      <td>{formatCell(row.y1990s)}</td>
                      <td>{formatCell(row.y2000s)}</td>
                      <td>{formatCell(row.y2010s)}</td>
                      <td>{formatCell(row.y2020s)}</td>
                      <td>{formatCell(row.y2030s)}</td>
                      <td>{row.movie_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">No pivot data yet.</p>
          )}
        </article>
      </section>

      <section className="grid single">
        <article className="card chart-card">
          <h2>Budget vs rating</h2>
          {scatterData.length > 0 ? (
            <ResponsiveContainer width="100%" height={420}>
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" dataKey="budget_millions" name="Budget" unit="M" />
                <YAxis type="number" dataKey="vote_average" name="Rating" domain={[0, 10]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Legend />
                <Scatter name="Movies" data={scatterData}>
                  {scatterData.map(row => (
                    <Cell key={row.movie_id} fill={SENTIMENT_COLORS[row.sentiment_label] ?? SENTIMENT_COLORS.unreviewed} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No budget data yet. Run TMDB with TMDB_INCLUDE_DETAILS=true to populate budget values.</p>
          )}
        </article>
      </section>
    </main>
  );
}

function MovieTable({ title, rows, valueColumn, valueLabel, percent = false }) {
  return (
    <article className="card table-card">
      <h2>{title}</h2>
      {rows.length > 0 ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Genre</th>
                <th>Year</th>
                <th>{valueLabel}</th>
                <th>Sentiment</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 10).map(movie => {
                const value = movie[valueColumn];
                return (
                  <tr key={movie.movie_id}>
                    <td>{movie.title}</td>
                    <td>{movie.genre}</td>
                    <td>{formatCell(movie.release_year)}</td>
                    <td>{percent ? `${pct(value)}%` : formatCell(value)}</td>
                    <td>{movie.sentiment_label ?? 'unreviewed'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No movie data yet.</p>
      )}
    </article>
  );
}
