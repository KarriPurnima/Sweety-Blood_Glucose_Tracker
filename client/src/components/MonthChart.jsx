import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SLOTS, formatDate } from '../constants.js';

const COLORS = ['#2563eb', '#f59e0b', '#10b981', '#8b5cf6'];

/** One line per time slot, across the days of the month so far. */
export default function MonthChart({ readings }) {
  const byDate = new Map();
  for (const r of readings) {
    if (!byDate.has(r.date)) byDate.set(r.date, { date: r.date });
    byDate.get(r.date)[r.slot] = r.value;
  }
  const data = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  if (data.length === 0) return null;

  return (
    <section className="card">
      <h2>Readings this month</h2>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" tickFormatter={(d) => String(Number(d.slice(8)))} />
            <YAxis domain={['dataMin - 10', 'dataMax + 10']} unit="" />
            <Tooltip labelFormatter={formatDate} formatter={(v) => [`${v} mg/dl`]} />
            <Legend />
            {SLOTS.map((slot, i) => (
              <Line
                key={slot.value}
                type="monotone"
                dataKey={slot.value}
                name={slot.label}
                stroke={COLORS[i]}
                connectNulls
                dot={{ r: 3 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
