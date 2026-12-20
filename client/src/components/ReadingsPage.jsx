import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { MAX_READINGS_PER_DAY, formatDate } from '../constants.js';
import ReadingForm from './ReadingForm.jsx';

export default function ReadingsPage({ date, onSelectDate, onChanged }) {
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const result = await api.listReadings({ date });
      setReadings(result.data);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    setLoading(true);
    setEditing(null);
    load();
  }, [load]);

  async function handleAdd(values) {
    await api.createReading(values);
    onChanged();
    // If it was saved for a different day, switch to that day so the new reading is visible.
    if (values.date !== date) onSelectDate(values.date);
    else await load();
  }

  async function handleUpdate(values) {
    await api.updateReading(editing.id, values);
    setEditing(null);
    onChanged();
    if (values.date !== date) onSelectDate(values.date);
    else await load();
  }

  async function handleDelete(reading) {
    if (!window.confirm(`Delete the ${reading.slotLabel} reading (${reading.value} mg/dl)?`)) return;
    try {
      await api.deleteReading(reading.id);
      await load();
      onChanged();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  return (
    <div className="stack">
      {editing ? (
        <ReadingForm
          key={editing.id}
          reading={editing}
          onSubmit={handleUpdate}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <ReadingForm defaultDate={date} onSubmit={handleAdd} />
      )}

      <section className="card">
        <h2>
          Readings for {formatDate(date)}{' '}
          <span className="muted small">
            ({readings.length}/{MAX_READINGS_PER_DAY})
          </span>
        </h2>

        {loadError && (
          <p className="error" role="alert">
            {loadError}
          </p>
        )}
        {loading ? (
          <p className="muted">Loading…</p>
        ) : readings.length === 0 ? (
          <p className="empty">No readings for this date yet. Add your first one above 👆</p>
        ) : (
          <ul className="reading-list">
            {readings.map((r) => (
              <li key={r.id}>
                <span className="slot">{r.slotLabel}</span>
                <span className="value">
                  {r.value} <small>mg/dl</small>
                </span>
                <span className="row-actions">
                  <button className="btn btn-small btn-ghost" onClick={() => setEditing(r)}>
                    Edit
                  </button>
                  <button className="btn btn-small btn-danger" onClick={() => handleDelete(r)}>
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
