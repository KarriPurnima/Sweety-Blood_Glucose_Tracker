import { formatRange } from '../constants.js';

export default function StatCard({ title, range, stats, children }) {
  return (
    <section className="card stat-card">
      <header>
        <h2>{title}</h2>
        <p className="muted">{formatRange(range)}</p>
      </header>

      {stats.count === 0 ? (
        <p className="empty">No readings in this period yet. Once you add some, they will show up here 🌱</p>
      ) : (
        <dl className="stats">
          <div>
            <dt>Highest</dt>
            <dd>{stats.highest}</dd>
          </div>
          <div>
            <dt>Lowest</dt>
            <dd>{stats.lowest}</dd>
          </div>
          <div>
            <dt>Average</dt>
            <dd>{stats.average.toFixed(1)}</dd>
          </div>
          <div>
            <dt>Readings</dt>
            <dd>{stats.count}</dd>
          </div>
        </dl>
      )}
      {stats.count > 0 && <p className="muted small">Values in mg/dl</p>}
      {children}
    </section>
  );
}
