import type { StatCardData } from "../../analytics/types.ts";

function formatChange(value: number, previous: number): { text: string; tone: string } {
  if (previous === 0) {
    return value === 0 ? { text: "No change", tone: "neutral" } : { text: "New", tone: "up" };
  }
  const percent = Math.round(((value - previous) / previous) * 100);
  if (percent === 0) return { text: "No change", tone: "neutral" };
  return { text: `${percent > 0 ? "+" : ""}${percent}%`, tone: percent > 0 ? "up" : "down" };
}

export default function StatCard({
  stat,
  onClick,
}: {
  stat: StatCardData;
  onClick?: () => void;
}) {
  const { label, value, previous, hint } = stat;
  const change = previous === null ? null : formatChange(value, previous);
  const content = (
    <>
      <p className="analytics-stat-label">{label}</p>
      <p className="analytics-stat-value">{value.toLocaleString()}</p>
      {change ? (
        <p className="analytics-stat-meta">
          <span className={`analytics-change ${change.tone}`}>{change.text}</span> vs previous period
        </p>
      ) : (
        hint && <p className="analytics-stat-meta">{hint}</p>
      )}
    </>
  );

  return onClick ? (
    <button type="button" className="analytics-stat-card analytics-stat-card-btn" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="analytics-stat-card">{content}</div>
  );
}
