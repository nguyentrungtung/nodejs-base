import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from 'recharts';

interface DataPoint {
  label?: string;
  name?: string;
  value: number;
  color?: string;
}

interface CategoryBarChartProps {
  data: DataPoint[];
  orientation?: 'vertical' | 'horizontal';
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

export function CategoryBarChart({ data, orientation = 'vertical', unit, height = 200 }: CategoryBarChartProps) {
  const normalized = data.map((d, i) => ({
    ...d,
    label: d.label ?? d.name ?? String(i),
    color: d.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length],
  }));

  if (orientation === 'horizontal') {
    return (
      <div aria-label="Horizontal bar chart">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={normalized} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} width={80} />
            <Tooltip formatter={(v) => [formatValue(v as number, unit)] as [string]} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
              {normalized.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div aria-label="Vertical bar chart">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={normalized} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
          <YAxis hide />
          <Tooltip formatter={(v) => [formatValue(v as number, unit)] as [string]} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {normalized.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
