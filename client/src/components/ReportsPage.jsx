import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../constants.js';
import StatCard from './StatCard.jsx';
import MonthChart from './MonthChart.jsx';

export default function ReportsPage({ date, dataVersion }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false; // ignore answers that arrive after the date changed
    setError('');
    api
      .getReports(date)
      .then((result) => !cancelled && setReport(result))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [date, dataVersion]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!report || report.date !== date) return <p className="muted">Loading reports…</p>;

  return (
    <div className="stack">
      <StatCard title="Daily report" range={report.daily.range} stats={report.daily.stats}>
        {report.daily.readings.length > 0 && (
          <table className="daily-table">
            <thead>
              <tr>
                <th>Time slot</th>
                <th>Reading (mg/dl)</th>
              </tr>
            </thead>
            <tbody>
              {report.daily.readings.map((r) => (
                <tr key={r.id}>
                  <td>{r.slotLabel}</td>
                  <td>{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </StatCard>

      <StatCard title="Month-to-date report" range={report.monthToDate.range} stats={report.monthToDate.stats} />
      <MonthChart readings={report.monthToDate.readings} />

      <StatCard title="Previous month report" range={report.monthly.range} stats={report.monthly.stats} />

      <p className="muted small">
        Reports are based on the selected date: {formatDate(date)}. Change it at the top of the page.
      </p>
    </div>
  );
}
