import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import FormError from '../components/FormError.jsx';
import HeartbeatStrip from '../components/HeartbeatStrip.jsx';
import ResponseChart from '../components/ResponseChart.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { INTERVAL_OPTIONS, formatTime, monitorState } from '../utils/format.js';

const REFRESH_MS = 15000;
const PERIODS = [
  { hours: 1, label: '1 hour' },
  { hours: 24, label: '24 hours' },
  { hours: 168, label: '7 days' },
];

export default function MonitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [stats, setStats] = useState(null);
  const [hours, setHours] = useState(24);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, c, s] = await Promise.all([api.getMonitor(id), api.getChecks(id, 50), api.getStats(id, hours)]);
      setMonitor(m.monitor);
      setChecks(c.checks);
      setStats(s);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id, hours]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const checkNow = async () => {
    setChecking(true);
    try {
      await api.checkNow(id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setChecking(false);
    }
  };

  const change = async (body) => {
    try {
      const { monitor: updated } = await api.updateMonitor(id, body);
      setMonitor(updated);
    } catch (err) {
      setError(err);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${monitor.name}" and all of its check history?`)) return;
    try {
      await api.deleteMonitor(id);
      navigate('/');
    } catch (err) {
      setError(err);
    }
  };

  if (loading) return <p className="page-note">Loading monitor…</p>;
  if (!monitor) {
    return (
      <div className="page-note">
        <FormError error={error} />
        <Link to="/">Back to all monitors</Link>
      </div>
    );
  }

  return (
    <>
      <Link to="/" className="back">
        All monitors
      </Link>
      <div className="detail-head">
        <div>
          <h1>{monitor.name}</h1>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="row-url">
            {monitor.url}
          </a>
        </div>
        <StatusBadge state={monitorState(monitor)} />
      </div>

      <FormError error={error} />

      <div className="toolbar">
        <button type="button" className="btn btn-primary" onClick={checkNow} disabled={checking}>
          {checking ? 'Checking…' : 'Check now'}
        </button>
        <label className="inline-label">
          Check
          <select value={monitor.intervalMinutes} onChange={(e) => change({ intervalMinutes: Number(e.target.value) })}>
            {INTERVAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => change({ isActive: !monitor.isActive })}>
          {monitor.isActive ? 'Pause' : 'Resume'}
        </button>
        <button type="button" className="btn btn-danger" onClick={remove}>
          Delete
        </button>
      </div>

      <section>
        <h2>Recent checks</h2>
        {checks.length === 0 ? (
          <p className="muted">No checks yet. The first one runs within about a minute.</p>
        ) : (
          <HeartbeatStrip checks={checks} />
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Summary</h2>
          <div className="segmented" role="group" aria-label="Time period">
            {PERIODS.map((p) => (
              <button key={p.hours} type="button" aria-pressed={hours === p.hours} onClick={() => setHours(p.hours)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <dl className="figures">
          <div>
            <dt>Uptime</dt>
            <dd>{stats?.uptimePercent == null ? '–' : `${stats.uptimePercent}%`}</dd>
          </div>
          <div>
            <dt>Average response</dt>
            <dd>{stats?.avgResponseMs == null ? '–' : `${stats.avgResponseMs} ms`}</dd>
          </div>
          <div>
            <dt>Checks</dt>
            <dd>{stats?.totalChecks ?? 0}</dd>
          </div>
        </dl>
      </section>

      <section>
        <h2>Response time</h2>
        <ResponseChart checks={checks} />
      </section>

      <section>
        <h2>History</h2>
        {checks.length === 0 ? (
          <p className="muted">Nothing to show yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Result</th>
                  <th>Status code</th>
                  <th>Response</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {checks.slice(0, 15).map((c) => (
                  <tr key={c._id}>
                    <td>{formatTime(c.checkedAt)}</td>
                    <td>
                      <StatusBadge state={c.status} />
                    </td>
                    <td>{c.statusCode ?? '–'}</td>
                    <td>{c.responseTimeMs} ms</td>
                    <td>{c.error || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
