import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface DataPoint {
  date: string;
  value: number;
}

interface TrendLineChartProps {
  data: DataPoint[];
  color?: string;
  unit?: string;
  height?: number;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function TrendLineChart({ data, color = '#3b82f6', unit, height = 200 }: TrendLineChartProps) {
  const showEvery = Math.max(1, Math.floor(data.length / 6));

  return (
    <div aria-label={`Trend line chart with ${data.length} data points`}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id={`gradient-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.2} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: '#6b7280' }}
            tickFormatter={(v, i) => (i % showEvery === 0 ? formatDate(v) : '')}
          />
          <Tooltip
            formatter={(value) => [`${value}${unit ? ` ${unit}` : ''}`, 'Value'] as [string, string]}
            labelFormatter={(label) => formatDate(label as string)}
            contentStyle={{ fontSize: 12, borderRadius: 6 }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#gradient-${color.replace('#', '')})`}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
