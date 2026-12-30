import { formatDateTime, formatRelativeTime } from "../../analytics/timeRanges.ts";
import type { ActivityItem, ActivityKind } from "../../analytics/types.ts";

const KIND_LABELS: Record<ActivityKind, string> = {
  registration: "User",
  post: "Blog",
  note: "Note",
  comment: "Comment",
  like: "Like",
  download: "Download",
};

interface RecentActivityListProps {
  items: ActivityItem[];
  now: number;
}

export default function RecentActivityList({ items, now }: RecentActivityListProps) {
  if (items.length === 0) {
    return <p className="analytics-empty">No activity in this period.</p>;
  }
  return (
    <ul className="analytics-activity-list">
      {items.map((item) => (
        <li key={item.id} className="analytics-activity-item">
          <span className={`analytics-activity-badge kind-${item.kind}`}>{KIND_LABELS[item.kind]}</span>
          <p className="analytics-activity-text">
            <strong>{item.actor}</strong> {item.description}
          </p>
          <time dateTime={new Date(item.timestamp).toISOString()} title={formatDateTime(item.timestamp)}>
            {formatRelativeTime(item.timestamp, now)}
          </time>
        </li>
      ))}
    </ul>
  );
}
