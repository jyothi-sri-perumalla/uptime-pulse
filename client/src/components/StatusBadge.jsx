const LABELS = { up: 'Up', down: 'Down', paused: 'Paused', pending: 'Pending' };

export default function StatusBadge({ state }) {
  return (
    <span className={`badge badge-${state}`}>
      <span className="dot" aria-hidden="true" />
      {LABELS[state]}
    </span>
  );
}
