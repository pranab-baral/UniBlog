import type { ReactNode } from "react";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  isEmpty?: boolean;
  emptyText?: string;
  className?: string;
  children: ReactNode;
}

export default function ChartCard({
  title,
  subtitle,
  isEmpty = false,
  emptyText = "No data for this period.",
  className = "",
  children,
}: ChartCardProps) {
  return (
    <section className={`analytics-chart-card ${className}`.trim()}>
      <header className="analytics-chart-header">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </header>
      {isEmpty ? <p className="analytics-empty">{emptyText}</p> : children}
    </section>
  );
}
