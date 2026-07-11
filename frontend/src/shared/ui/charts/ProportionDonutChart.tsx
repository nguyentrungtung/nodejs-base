import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DataPoint {
  name: string;
  value: number;
  color?: string;
}

interface ProportionDonutChartProps {
  data: DataPoint[];
  unit?: string;
  height?: number;
}

const DEFAULT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

function formatValue(v: number, unit?: string): string {
  if (unit === 'bytes') return formatBytes(v);
  return `${v.toLocaleString()}${unit ? ` ${unit}` : ''}`;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export function ProportionDonutChart({ data, unit, height = 200 }: ProportionDonutChartProps) {
  const colored = data.map((d, i) => ({ ...d, color: d.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length] }));

  return (
    <div aria-label="Donut chart showing proportions">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={colored}
            cx="50%"
            cy="45%"
            innerRadius={45}
            outerRadius={70}
            paddingAngle={2}
            dataKey="value"
          >
            {colored.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Pie>
          <Tooltip formatter={(v) => [formatValue(v as number, unit)] as [string]} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
          <Legend
            formatter={(value, entry) => (
              <span style={{ fontSize: 11, color: '#6b7280' }}>
                {value}: {formatValue((entry.payload as DataPoint).value, unit)}
              </span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
