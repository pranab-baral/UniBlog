import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AXIS_STYLE, GRID_COLOR, type ChartSeries } from "./chartTheme.ts";

interface ComparisonBarChartProps {
  data: object[];
  categoryKey: string;
  series: ChartSeries[];
  horizontal?: boolean;
  height?: number;
}

export default function ComparisonBarChart({
  data,
  categoryKey,
  series,
  horizontal = false,
  height = 280,
}: ComparisonBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 8, right: 12, left: horizontal ? 8 : -12, bottom: 0 }}
      >
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" allowDecimals={false} tick={AXIS_STYLE} tickLine={false} axisLine={false} />
            <YAxis
              type="category"
              dataKey={categoryKey}
              width={150}
              tick={AXIS_STYLE}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: string) => (value.length > 22 ? `${value.slice(0, 21)}…` : value)}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={categoryKey} tick={AXIS_STYLE} tickLine={false} axisLine={{ stroke: GRID_COLOR }} interval={0} />
            <YAxis allowDecimals={false} tick={AXIS_STYLE} tickLine={false} axisLine={false} />
          </>
        )}
        <Tooltip cursor={{ fill: "rgba(30, 58, 110, 0.06)" }} contentStyle={{ borderRadius: 8, borderColor: "#d6e0ea", fontSize: 13 }} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((item) => (
          <Bar
            key={item.key}
            dataKey={item.key}
            name={item.label}
            fill={item.color}
            radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
            maxBarSize={horizontal ? 22 : 38}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
