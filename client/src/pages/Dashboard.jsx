import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import MonitorForm from '../components/MonitorForm.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import FormError from '../components/FormError.jsx';
import { monitorState, timeAgo } from '../utils/format.js';

const REFRESH_MS = 15000;

function headline(monitors) {
  if (monitors.length === 0) return { text: 'Nothing is being watched yet.', state: 'pending' };
  const active = monitors.filter((m) => m.isActive);
  const down = active.filter((m) => m.lastStatus === 'down').length;
  const waiting = active.filter((m) => !m.lastStatus).length;
  if (down > 0) {
    return { text: `${down} of ${monitors.length} monitor${monitors.length > 1 ? 's are' : ' is'} down.`, state: 'down' };
  }
  if (active.length === 0) return { text: 'All monitors are paused.', state: 'paused' };
  if (waiting > 0) return { text: 'Running the first checks…', state: 'pending' };
  return { text: 'Everything is up.', state: 'up' };
}

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.listMonitors();
      setMonitors(data.monitors);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load once, then refresh in the background so statuses stay current.
  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const replace = (updated) => setMonitors((list) => list.map((m) => (m._id === updated._id ? updated : m)));

  const togglePause = async (monitor) => {
    try {
      const { monitor: updated } = await api.updateMonitor(monitor._id, { isActive: !monitor.isActive });
      replace(updated);
    } catch (err) {
      setError(err);
    }
  };

  const remove = async (monitor) => {
    if (!window.confirm(`Delete "${monitor.name}" and all of its check history?`)) return;
    try {
      await api.deleteMonitor(monitor._id);
      setMonitors((list) => list.filter((m) => m._id !== monitor._id));
    } catch (err) {
      setError(err);
    }
  };

  const status = headline(monitors);

  return (
    <>
      <h1 className="headline">
        <span className={`dot dot-large dot-${status.state}`} aria-hidden="true" />
        {loading ? 'Loading…' : status.text}
      </h1>

      <MonitorForm onCreated={(m) => setMonitors((list) => [m, ...list])} />
      <FormError error={error} />

      {!loading && monitors.length === 0 && (
        <p className="empty">Add your first website above. The first check runs within a minute.</p>
      )}

      <ul className="rows">
        {monitors.map((m) => (
          <li key={m._id} className="row">
            <StatusBadge state={monitorState(m)} />
            <div className="row-main">
              <Link to={`/monitors/${m._id}`} className="row-name">
                {m.name}
              </Link>
              <span className="row-url">{m.url}</span>
            </div>
            <span className="row-meta">Every {m.intervalMinutes} min</span>
            <span className="row-meta">{timeAgo(m.lastCheckedAt)}</span>
            <div className="row-actions">
              <button type="button" className="btn btn-quiet" onClick={() => togglePause(m)}>
                {m.isActive ? 'Pause' : 'Resume'}
              </button>
              <button type="button" className="btn btn-quiet btn-danger" onClick={() => remove(m)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
