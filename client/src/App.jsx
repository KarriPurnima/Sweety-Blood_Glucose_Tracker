import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { todayLocal } from './constants.js';
import AuthForm from './components/AuthForm.jsx';
import ReadingsPage from './components/ReadingsPage.jsx';
import ReportsPage from './components/ReportsPage.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(getToken()));
  const [tab, setTab] = useState('readings');
  const [date, setDate] = useState(todayLocal());
  // Bumped whenever a reading changes so the reports refetch when you open them.
  const [dataVersion, setDataVersion] = useState(0);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // If a token is saved from a previous visit, restore the session.
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then(({ user: me }) => setUser(me))
      .catch(() => setToken(null))
      .finally(() => setCheckingSession(false));
  }, []);

  function handleAuthenticated({ token, user: me }) {
    setToken(token);
    setUser(me);
    setTab('readings');
  }

  if (checkingSession) return <p className="center-note">Loading…</p>;
  if (!user) return <AuthForm onAuthenticated={handleAuthenticated} />;

  return (
    <div className="app">
      <header className="topbar">
        <h1>🩸 Sweety</h1>
        <div className="topbar-right">
          <span>Hi, {user.name}</span>
          <button className="btn btn-ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <nav className="toolbar">
        <div className="tabs" role="tablist">
          {[
            ['readings', 'Readings'],
            ['reports', 'Reports'],
          ].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? 'tab active' : 'tab'}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="date-picker">
          Selected date
          <input
            type="date"
            value={date}
            max={todayLocal()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </label>
      </nav>

      <main>
        {tab === 'readings' ? (
          <ReadingsPage date={date} onSelectDate={setDate} onChanged={() => setDataVersion((v) => v + 1)} />
        ) : (
          <ReportsPage date={date} dataVersion={dataVersion} />
        )}
      </main>
    </div>
  );
}
