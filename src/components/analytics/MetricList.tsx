interface MetricListProps {
  items: { label: string; value: string | number }[];
}

export default function MetricList({ items }: MetricListProps) {
  return (
    <dl className="analytics-metric-list">
      {items.map((item) => (
        <div key={item.label} className="analytics-metric">
          <dt>{item.label}</dt>
          <dd>{typeof item.value === "number" ? item.value.toLocaleString() : item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
