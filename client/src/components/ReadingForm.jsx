import { useEffect, useState } from 'react';
import { SLOTS, todayLocal } from '../constants.js';
import { validateReadingForm } from '../validation.js';

/**
 * Add / edit form for one reading.
 *  - `reading`: when given, the form edits that reading; otherwise it adds a new one.
 *  - `defaultDate`: the date pre-filled when adding.
 *  - `onSubmit({ date, slot, value })`: must return a promise; if it throws, the message is shown.
 */
export default function ReadingForm({ reading, defaultDate, onSubmit, onCancel }) {
  const isEditing = Boolean(reading);
  const [date, setDate] = useState(reading?.date ?? defaultDate ?? todayLocal());
  const [slot, setSlot] = useState(reading?.slot ?? SLOTS[0].value);
  const [value, setValue] = useState(reading ? String(reading.value) : '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // When adding, follow the date chosen at the top of the page.
  useEffect(() => {
    if (!isEditing && defaultDate) setDate(defaultDate);
  }, [defaultDate, isEditing]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const problem = validateReadingForm({ date, slot, value });
    if (problem) {
      setError(problem);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ date, slot, value: Number(value) });
      if (!isEditing) setValue(''); // ready for the next reading
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card reading-form" onSubmit={handleSubmit} noValidate>
      <h2>{isEditing ? 'Edit reading' : 'Add a reading'}</h2>

      <div className="form-row">
        <label>
          Date
          <input type="date" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label>
          Time slot
          <select value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Glucose value (mg/dl)
          <input
            type="number"
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. 110"
          />
        </label>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Add reading'}
        </button>
        {isEditing && (
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
