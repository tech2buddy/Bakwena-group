/** Small, dependency-free charts for the admin overview. Rendered on the server; hover tooltips are CSS-only. */

function niceMax(n: number): number {
  if (n <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(n)));
  const m = n / step;
  return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * step;
}

export function DailyBars({ data, label }: { data: { day: string; label: string; value: number }[]; label: string }) {
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const ticks = [max, max / 2, 0];
  const mid = Math.floor((data.length - 1) / 2);
  return (
    <figure className="a-bars" aria-label={label}>
      <div className="a-bars-plot">
        <div className="a-bars-grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ bottom: `${(t / max) * 100}%` }}>
              <em>{t}</em>
            </span>
          ))}
        </div>
        <div className="a-bars-cols" aria-hidden="true">
          {data.map((d) => (
            <div key={d.day} className="a-col" data-tip={`${d.label} · ${d.value} ${d.value === 1 ? "application" : "applications"}`}>
              <i style={{ height: d.value ? `max(4px, ${(d.value / max) * 100}%)` : 0 }} />
            </div>
          ))}
        </div>
      </div>
      <div className="a-bars-x" aria-hidden="true">
        <span>{data[0]?.label}</span>
        {data.length > 2 && <span>{data[mid]?.label}</span>}
        <span>{data[data.length - 1]?.label}</span>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Labelled horizontal bars. Values are shown as text, so colour is never the only cue. */
export function BarList({
  items,
  total,
  label,
}: {
  items: { key: string; label: string; value: number; href?: string }[];
  total: number;
  label: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="a-barlist" aria-label={label}>
      {items.map((i) => {
        const pct = total ? Math.round((i.value / total) * 100) : 0;
        const row = (
          <>
            <span className="a-barlist-label">{i.label}</span>
            <span className="a-barlist-track" aria-hidden="true">
              <i style={{ width: i.value ? `max(3px, ${(i.value / max) * 100}%)` : 0 }} />
            </span>
            <span className="a-barlist-val">
              <b>{i.value}</b>
              <small>{pct}%</small>
            </span>
          </>
        );
        return <li key={i.key}>{i.href ? <a href={i.href}>{row}</a> : <div>{row}</div>}</li>;
      })}
    </ul>
  );
}

/** One bar split into parts, with a legend that carries the numbers. */
export function SplitBar({ parts, label }: { parts: { key: string; label: string; value: number; tone: string }[]; label: string }) {
  const total = parts.reduce((t, p) => t + p.value, 0) || 1;
  return (
    <div className="a-split" aria-label={label} role="group">
      <div className="a-split-bar" aria-hidden="true">
        {parts.map((p) =>
          p.value ? <i key={p.key} className={p.tone} style={{ flexGrow: p.value }} title={`${p.label}: ${p.value}`} /> : null,
        )}
      </div>
      <ul className="a-split-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <i className={p.tone} aria-hidden="true" />
            <span>{p.label}</span>
            <b>{p.value}</b>
            <small>{Math.round((p.value / total) * 100)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Circular score (0–100). */
export function ScoreRing({ score, size = 112 }: { score: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const tone = score >= 75 ? "hi" : score >= 50 ? "mid" : "lo";
  return (
    <div className={`a-ring ${tone}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="track" />
        <circle cx="50" cy="50" r={r} className="val" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <span>
        <b>{score}</b>
        <small>of 100</small>
      </span>
    </div>
  );
}

export function ScorePill({ score }: { score: number }) {
  const tone = score >= 75 ? "hi" : score >= 50 ? "mid" : "lo";
  return (
    <span className={`a-score ${tone}`}>
      <span className="a-score-track" aria-hidden="true">
        <i style={{ width: `${score}%` }} />
      </span>
      <b>{score}</b>
    </span>
  );
}
