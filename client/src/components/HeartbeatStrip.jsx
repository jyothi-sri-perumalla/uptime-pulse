import { formatTime } from '../utils/format.js';

const SLOTS = 50;

// One thin bar per check, oldest on the left. Green = up, red = down.
export default function HeartbeatStrip({ checks }) {
  const ordered = [...checks].reverse();
  const empty = Math.max(0, SLOTS - ordered.length);
  const downCount = ordered.filter((c) => c.status === 'down').length;
  return (
    <div
      className="strip"
      role="img"
      aria-label={`Last ${ordered.length} checks: ${ordered.length - downCount} up, ${downCount} down`}
    >
      {Array.from({ length: empty }, (_, i) => (
        <span key={`empty-${i}`} className="bar bar-empty" />
      ))}
      {ordered.map((c) => (
        <span
          key={c._id}
          className={`bar bar-${c.status}`}
          title={`${formatTime(c.checkedAt)}: ${c.status}, ${c.responseTimeMs} ms`}
        />
      ))}
    </div>
  );
}
