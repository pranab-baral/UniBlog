import { Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { NamedValue } from "../../analytics/types.ts";
import { CHART_COLORS } from "./chartTheme.ts";

interface DonutChartProps {
  data: NamedValue[];
  centerLabel: string;
  colors?: string[];
  height?: number;
}

export default function DonutChart({
  data,
  centerLabel,
  colors = CHART_COLORS,
  height = 260,
}: DonutChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const coloredData = data.map((item, index) => ({ ...item, fill: colors[index % colors.length] }));

  return (
    <div className="analytics-donut">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={coloredData}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="#fff"
          />
          <Tooltip
            contentStyle={{ borderRadius: 8, borderColor: "#d6e0ea", fontSize: 13 }}
            formatter={(value, name) => {
              const count = Number(value);
              const share = total ? Math.round((count / total) * 100) : 0;
              return [`${count.toLocaleString()} (${share}%)`, name];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
        </PieChart>
      </ResponsiveContainer>
      <div className="analytics-donut-center" aria-hidden="true">
        <strong>{total.toLocaleString()}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}
