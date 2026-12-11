import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Recharts clones this element for each data point; red dots mark failed checks.
function StatusDot({ cx, cy, payload }) {
  if (cx == null || cy == null) return null;
  return <circle cx={cx} cy={cy} r={3.5} fill={payload.status === 'up' ? '#3B4BDB' : '#B42F2F'} />;
}

export default function ResponseChart({ checks }) {
  const data = [...checks].reverse().map((c) => ({
    time: new Date(c.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    ms: c.responseTimeMs,
    status: c.status,
  }));
  if (data.length < 2) {
    return <p className="muted">The chart appears once two checks have run.</p>;
  }
  return (
    <div className="chart" role="img" aria-label="Response time of the most recent checks">
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#D5DAE3" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="time" tick={{ fontSize: 12 }} minTickGap={32} />
          <YAxis tick={{ fontSize: 12 }} unit=" ms" width={70} />
          <Tooltip formatter={(v) => [`${v} ms`, 'Response time']} />
          <Line type="monotone" dataKey="ms" stroke="#3B4BDB" strokeWidth={2} dot={<StatusDot />} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
