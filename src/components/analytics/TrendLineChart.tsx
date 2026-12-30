import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPoint } from "../../analytics/types.ts";
import { AXIS_STYLE, GRID_COLOR, type ChartSeries } from "./chartTheme.ts";

interface TrendLineChartProps {
  data: TrendPoint[];
  series: ChartSeries[];
  height?: number;
}

export default function TrendLineChart({ data, series, height = 280 }: TrendLineChartProps) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());

  function toggleSeries(key: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" tick={AXIS_STYLE} tickLine={false} axisLine={{ stroke: GRID_COLOR }} minTickGap={16} />
        <YAxis allowDecimals={false} tick={AXIS_STYLE} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ borderRadius: 8, borderColor: "#d6e0ea", fontSize: 13 }} />
        {series.length > 1 && (
          <Legend
            wrapperStyle={{ fontSize: 12, cursor: "pointer" }}
            onClick={(entry) => toggleSeries(String(entry.dataKey))}
            formatter={(value, entry) => (
              <span style={{ color: hidden.has(String(entry.dataKey)) ? "#a0aec0" : "#324660" }}>
                {value}
              </span>
            )}
          />
        )}
        {series.map((item) => (
          <Line
            key={item.key}
            type="monotone"
            dataKey={item.key}
            name={item.label}
            stroke={item.color}
            strokeWidth={2.4}
            dot={data.length <= 13 ? { r: 3 } : false}
            activeDot={{ r: 5 }}
            hide={hidden.has(item.key)}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
