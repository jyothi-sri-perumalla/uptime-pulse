import { useState } from 'react';
import { api } from '../api/client.js';
import { INTERVAL_OPTIONS } from '../utils/format.js';
import FormError from './FormError.jsx';

const EMPTY = { name: '', url: '', intervalMinutes: 5 };

export default function MonitorForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { monitor } = await api.createMonitor({
        ...form,
        intervalMinutes: Number(form.intervalMinutes),
      });
      setForm(EMPTY);
      onCreated(monitor);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panel add-form" onSubmit={submit}>
      <h2>Watch a website</h2>
      <div className="add-grid">
        <label>
          Name
          <input value={form.name} onChange={update('name')} placeholder="Company site" required maxLength={60} />
        </label>
        <label>
          Address
          <input value={form.url} onChange={update('url')} placeholder="https://example.com" required type="url" />
        </label>
        <label>
          Check
          <select value={form.intervalMinutes} onChange={update('intervalMinutes')}>
            {INTERVAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Adding…' : 'Add monitor'}
        </button>
      </div>
      <FormError error={error} />
    </form>
  );
}
